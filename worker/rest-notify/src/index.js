import { boundedJSON, globalTake, clientKey } from "../../src/security.js";
export { GlobalLimiter } from "../../src/security.js";
// Separate from FORGE's AI and analytics. No workout or profile data is sent.
// Web Push without a payload (RFC 8030/8292): the PWA shows a fixed local message.
const HOSTS = new Set(["web.push.apple.com","fcm.googleapis.com","updates.push.services.mozilla.com","push.services.mozilla.com"]);
const ORIGIN = "https://feadal.github.io";
const MAX_DELAY=30*60*1000, MAX_LATE=45*1000, KEEP_REV=60*60*1000;
const utf8=new TextEncoder();
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const b64u=(bytes)=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64=(s)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
function keys(env){
  const jwk=JSON.parse(env.VAPID_PRIVATE_JWK||"null");
  if(!jwk||jwk.kty!=="EC"||jwk.crv!=="P-256"||!jwk.d||unb64(jwk.x).length!==32||unb64(jwk.y).length!==32)throw Error("VAPID config");
  const raw=new Uint8Array(65);raw[0]=4;raw.set(unb64(jwk.x),1);raw.set(unb64(jwk.y),33);
  return {jwk,publicKey:b64u(raw)};
}
export function endpointOK(s){
  if(typeof s!=="string"||s.length>2048)return false;
  try {
    const u=new URL(s);
    return u.protocol==="https:"&&HOSTS.has(u.hostname)&&!u.port&&!u.username&&!u.password&&!u.hash&&u.pathname.length>1;
  }catch{return false;}
}
export async function authorization(endpoint,env,now=Date.now()){
  const {jwk,publicKey}=keys(env);
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
  const enc=(obj)=>b64u(utf8.encode(JSON.stringify(obj)));
  const header=enc({typ:"JWT",alg:"ES256"});
  const claims=enc({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+3600,sub:"https://feadal.github.io/forge/"});
  const signed=header+"."+claims;
  const signature=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,utf8.encode(signed));
  return "vapid t="+signed+"."+b64u(signature)+", k="+publicKey;
}
export default {
  async fetch(req,env){
    const origin=req.headers.get("Origin");
    const allowed=(env.ALLOWED_ORIGINS||ORIGIN).split(",").map(x=>x.trim()).includes(origin);
    if(!allowed)return json({err:"origin"},403);
    const cors={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Access-Control-Max-Age":"600","Vary":"Origin"};
    const wrap=r=>new Response(r.body,{status:r.status,headers:{...Object.fromEntries(r.headers),...cors}});
    if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
    if(req.method!=="POST")return wrap(json({err:"method"},405));
    const path=new URL(req.url).pathname;
    if(path!=="/key"&&path!=="/timer")return wrap(json({err:"route"},404));
    try {
      // The public VAPID key is cheap local data, not a notification or paid API
      // request. Isolate it from timer quota and DO usage; one source can't lock out
      // everyone else by exhausting a shared key-request lane.
      if(path==="/key"){
        if(env.KEY_IP&&!(await env.KEY_IP.limit({key:clientKey(req)})).success)return wrap(json({err:"rate"},429));
        return wrap(json({publicKey:keys(env).publicKey}));
      }
      if(env.PER_IP&&!(await env.PER_IP.limit({key:clientKey(req)})).success)return wrap(json({err:"rate"},429));
      let b;
      try{b=await boundedJSON(req,4096);}catch(e){return wrap(json({err:e.status===413?"size":"input"},e.status===413?413:400));}
      if(!b||typeof b.token!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(b.token)||!Number.isSafeInteger(b.rev)||b.rev<1)return wrap(json({err:"input"},400));
      const cancel=b.delay===null;
      if(!cancel&&(!Number.isFinite(b.delay)||b.delay<0||b.delay>MAX_DELAY||!endpointOK(b.endpoint)))return wrap(json({err:"input"},400));
      const global=await globalTake(env,"restTimer",req);
      if(global)return wrap(json({err:global===429?"rate":"unavailable"},global));
      keys(env); // validate VAPID config before scheduling
      const id=env.TIMERS.idFromName(b.token);
      return wrap(await env.TIMERS.get(id).fetch("https://timer.internal/change",{method:"POST",body:JSON.stringify({rev:b.rev,due:cancel?null:Date.now()+Math.round(b.delay),endpoint:cancel?null:b.endpoint})}));
    }catch{ return wrap(json({err:"unavailable"},503)); }
  }
};
export class RestTimer {
  constructor(ctx,env){this.storage=ctx.storage;this.env=env;}
  async fetch(req){
    const b=await req.json(), prev=await this.storage.get("timer");
    if(prev&&b.rev<=prev.rev)return json({ok:true,stale:true});
    const next={rev:b.rev,due:b.due,endpoint:b.endpoint};
    // Keep an ordering marker for an hour after cancellation or delivery, not the endpoint.
    await this.storage.put("timer",next);
    await this.storage.setAlarm(b.due===null?Date.now()+KEEP_REV:b.due);
    return json({ok:true});
  }
  async alarm(){
    const t=await this.storage.get("timer");
    if(!t)return;
    if(t.due===null){await this.storage.delete("timer");return;}
    if(t.due>Date.now()){await this.storage.setAlarm(t.due);return;}
    if(Date.now()-t.due<=MAX_LATE&&endpointOK(t.endpoint)){
      const auth=await authorization(t.endpoint,this.env);
      // A newer timer or a skip may have arrived while signing.
      const current=await this.storage.get("timer");
      if(!current||current.rev!==t.rev)return;
      // Older Workers compatibility dates reject redirect: "error" before fetching.
      // Manual mode never follows redirects (including off-allowlist targets).
      let res;
      try{res=await fetch(t.endpoint,{method:"POST",headers:{Authorization:auth,TTL:"30",Urgency:"high",Topic:"forge-rest"},redirect:"manual",signal:AbortSignal.timeout(8000)});}
      catch(e){console.warn("rest push transport failure",e instanceof TypeError?"TypeError":e?.name==="TimeoutError"?"TimeoutError":"Other");const latest=await this.storage.get("timer");if(latest?.rev===t.rev)throw Error("push transport");return;}
      // Only status, never endpoint, token, or any device information.
      console.log("rest push HTTP status",res.status);
      if(res.status>=500||res.status===429){const latest=await this.storage.get("timer");if(latest?.rev===t.rev)throw Error("push retry");return;}
      // Permanent failures (including expired subscription) are not retried.
    }
    const current=await this.storage.get("timer");
    if(current?.rev===t.rev){await this.storage.put("timer",{rev:t.rev,due:null,endpoint:null});await this.storage.setAlarm(Date.now()+KEEP_REV);}
  }
}
