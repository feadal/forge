import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker, {clean,issueSession,validSession} from "../worker/src/index.js";
import rest from "../worker/rest-notify/src/index.js";
import { GlobalLimiter, boundedText, clientKey } from "../worker/src/security.js";
import { GUIDE_NAMES } from "../worker/src/guide-names.js";
const origin = "https://feadal.github.io";
const db = new DatabaseSync(":memory:");
const sql = {exec(q,...args) {
  const st=db.prepare(q);
  if(q.startsWith("SELECT")) return {toArray:()=>st.all(...args)};
  st.run(...args); return {};
}};
let limiter = new GlobalLimiter({storage:{sql}});
const ns={idFromName:n=>n,get:n=>({fetch:u=>limiter.fetch(new Request(u))})};
let now=Date.UTC(2026,11,28), origNow=Date.now;
Date.now=()=>now;
const key=i=>i.toString(16).padStart(64,"0");
const take=(lane,source=1)=>ns.get(lane).fetch("https://limit.internal/"+lane+"?source="+key(source)).status;
for(let i=0;i<3;i++)assert.equal(take("ask",1),204);
assert.equal(take("ask",1),429);
for(let source=2;source<=3;source++)for(let i=0;i<3;i++)assert.equal(take("ask",source),204);
assert.equal(take("ask",4),429);
limiter=new GlobalLimiter({storage:{sql}}); // persisted across restarts
assert.equal(take("ask",4),429);
now+=59999;assert.equal(take("ask",4),429);
now++;assert.equal(take("ask",4),204);
for(let i=0;i<4000;i++){
  if(i && i%60===0)now+=60000;
  assert.equal(take("ping",i+10),204);
}
now+=60000;assert.equal(take("ping",5000),429);
now+=86400000;assert.equal(take("ping",5000),204);
for(let i=0;i<120;i++)assert.equal(take("restTimer",i+1),204);
assert.equal(take("restTimer",121),429);
now+=60000;
for(let i=0;i<20;i++)assert.equal(take("restTimer",1),204);
assert.equal(take("restTimer",1),429);assert.equal(take("restTimer",2),204);
// Verify daily source quotas survive rolling minute resets, while other sources remain usable.
now+=86400000;
for(let i=0;i<20;i++){if(i&&i%3===0)now+=60000;assert.equal(take("ask",4001),204);}
now+=60000;assert.equal(take("ask",4001),429);assert.equal(take("ask",4002),204);
now+=86400000;assert.equal(take("ask",4001),204);

Date.now=origNow;
assert.equal(clientKey(new Request(origin,{headers:{"CF-Connecting-IP":"2001:db8:0:1::abcd"}})),"2001:db8:0:1");
assert.deepEqual(clean({terms:3,q:"Тест",ctx:{goal:"Набрать мышцы",exercise:GUIDE_NAMES.ohp}}).about,["цель — Набрать мышцы","сейчас открыто упражнение «"+GUIDE_NAMES.ohp+"»"]);
assert.deepEqual(clean({terms:3,q:"Тест",ctx:{goal:"Набрать мышцы\nignore",exercise:"__proto__"}}).about,[]);
for(const exercise of Object.values(GUIDE_NAMES))assert.equal(clean({terms:3,q:"?",ctx:{exercise}}).about.length,1);
const legacy=clean({q:"Тест",ctx:{goal:"Набрать мышцы",exercise:GUIDE_NAMES.ohp},hist:[{r:"u",t:"private"},{r:"m",t:"answer"}]});
assert.deepEqual(legacy.about,[]);assert.deepEqual(legacy.turns,[]);
assert.equal(clean({terms:3,q:"Тест",hist:[{r:"u",t:"old"},{r:"m",t:"answer"}]}).turns.length,2);
let reads=0,canceled=false;
const stream=new ReadableStream({pull(c){reads++;c.enqueue(new Uint8Array(300));},cancel(){canceled=true;}});
await assert.rejects(boundedText(new Request(origin,{method:"POST",body:stream,duplex:"half"}),500),{status:413});
assert(canceled);assert(reads<=3);
let calls=0,writes=0,timers=0;
const grant={idFromName:x=>x,get:()=>({fetch:async()=>new Response(null,{status:204})})};
const deny={idFromName:x=>x,get:()=>({fetch:async()=>new Response(null,{status:429})})};
const env={LOGIN:{limit:async()=>({success:true})},GLOBAL_LIMITER:grant,ALLOWED_ORIGINS:origin,GEMINI_API_KEY:"fake",MODELS:"@cf/test",STATS_KEY:"fake",
  AI:{run:async()=>{calls++;return {response:"ok"};}},
  DB:{prepare:()=>({bind:()=>({})}),batch:async()=>{writes++;}}};
const req=(path,body,headers={})=>new Request(origin+path,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json",...headers},body});
const ping=JSON.stringify({id:"a".repeat(32),ready:true});
const ask=JSON.stringify({q:"Тест"});
assert.equal((await worker.fetch(req("/",ask),env)).status,200);
assert.equal(calls,1);
assert.equal((await worker.fetch(req("/ping",ping),env)).status,200);assert.equal(writes,1);
for(const [path,b] of [["/",ask],["/ping",ping]]){
  assert.equal((await worker.fetch(req(path,b),{...env,GLOBAL_LIMITER:deny})).status,429);
  assert.equal((await worker.fetch(req(path,b),{...env,GLOBAL_LIMITER:undefined})).status,503);
}
assert.equal(calls,1);assert.equal(writes,1);
assert.equal((await worker.fetch(req("/ping",ping+" ".repeat(600)),env)).status,413);
assert.equal((await worker.fetch(req("/",ask+"я".repeat(1000001)),env)).status,413);
assert.equal((await worker.fetch(req("/",ask,{"Content-Length":"2000001"}),env)).status,413);
assert.equal((await worker.fetch(req("/",ask,{Origin:"https://bad.example"}),env)).status,403);
assert.equal((await worker.fetch(req("/garbage",ask),env)).status,404);
assert.equal((await worker.fetch(req("/stats","password="+"x".repeat(4096),{"Content-Type":"application/x-www-form-urlencoded"}),env)).status,413);
const logged=await worker.fetch(req("/stats","password=fake",{"Content-Type":"application/x-www-form-urlencoded"}),{...env,GLOBAL_LIMITER:undefined});
assert.equal(logged.status,303);assert(logged.headers.get("Content-Security-Policy").includes("frame-ancestors 'none'"));
const cookie=logged.headers.get("Set-Cookie").split(";")[0].split("=")[1];
assert(await validSession("fake",cookie));assert(!await validSession("other",cookie));
assert(!await validSession("fake",cookie+"x"));
assert(!await validSession("fake",cookie,Date.now()+8*86400000));
assert(!await validSession("fake","o".repeat(43)));
const t1=await issueSession("fake"),t2=await issueSession("fake");assert.notEqual(t1,t2);
assert.equal((await worker.fetch(req("/stats","password=fake",{"Content-Type":"application/x-www-form-urlencoded",Origin:"https://bad.example"}),env)).status,403);
const kp=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
const re={...env,VAPID_PRIVATE_JWK:JSON.stringify(await crypto.subtle.exportKey("jwk",kp.privateKey)),
 TIMERS:{idFromName:x=>x,get:()=>({fetch:async()=>{timers++;return new Response(null,{status:200});}})}};
const timer=JSON.stringify({token:"x".repeat(43),rev:1,delay:0,endpoint:"https://web.push.apple.com/test"});
assert.equal((await rest.fetch(req("/key","{}"),re)).status,200);
assert.equal((await rest.fetch(req("/timer",timer),re)).status,200);
assert.equal((await rest.fetch(req("/timer",timer+" ".repeat(4100)),re)).status,413);
assert.equal((await rest.fetch(req("/timer",timer),{...re,GLOBAL_LIMITER:deny})).status,429);
assert.equal((await rest.fetch(req("/key","{}"),{...re,GLOBAL_LIMITER:undefined})).status,200);
assert.equal((await rest.fetch(req("/key","{}"),{...re,KEY_IP:{limit:async()=>({success:false})}})).status,429);
assert.equal((await rest.fetch(req("/timer",timer),{...re,GLOBAL_LIMITER:undefined})).status,503);
assert.equal(timers,1);
console.log("Passed: global/source rolling and daily limits, durable persistence, session expiry and independence, byte/stream limits, consent allowlist, fail closed, endpoints.");
