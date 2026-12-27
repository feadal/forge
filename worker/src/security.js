// Free-tier work budgets: rolling minute + UTC day; and a smaller slice per source.
// Source identifiers are daily HMAC pseudonyms, never raw IPs. Rejected calls don't write.
const LIMITS = Object.freeze({
  // [global/min, global/day, source/min, source/day]
  ask: [9, 120, 3, 20], ping: [60, 4000, 6, 50],
  restTimer: [120, 6000, 20, 300],
});
const DAY = 86400000;
export class GlobalLimiter {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS counter (lane TEXT PRIMARY KEY, times TEXT NOT NULL, day INTEGER NOT NULL, n INTEGER NOT NULL)");
  }
  fetch(req) {
    const url = new URL(req.url), lane = url.pathname.slice(1), source = url.searchParams.get("source");
    if (!Object.hasOwn(LIMITS, lane)) return new Response(null, {status:404});
    if (!source || !/^[a-f0-9]{64}$/.test(source)) return new Response(null, {status:400});
    const [max,daily,sourceMax,sourceDaily] = LIMITS[lane], now=Date.now(), day=Math.floor(now/DAY);
    const get = key => this.sql.exec("SELECT times, day, n FROM counter WHERE lane = ?",key).toArray()[0];
    const state = row => ({times:row?JSON.parse(row.times).filter(t=>t>now-60000):[],n:row?.day===day?row.n:0});
    const save = (key,v)=>this.sql.exec("INSERT INTO counter VALUES (?, ?, ?, ?) ON CONFLICT(lane) DO UPDATE SET times=excluded.times, day=excluded.day, n=excluded.n",key,JSON.stringify([...v.times,now]),day,v.n+1);
    const globalRow=get(lane), global=state(globalRow);
    function wait(v,minute,cap){
      if(v.n>=cap)return (day+1)*DAY-now;
      return v.times.length>=minute?Math.max(1,v.times[0]+60000-now):0;
    }
    const globalWait=wait(global,max,daily);
    if(globalWait)return new Response(null,{status:429,headers:{"X-Global-Wait":String(globalWait)}});
    const key=lane+":"+source, local=state(get(key));
    if(wait(local,sourceMax,sourceDaily))return new Response(null,{status:429});
    // Keys rotate daily. Delete yesterday's pseudonyms at the first successful call.
    if(globalRow && globalRow.day!==day)this.sql.exec("DELETE FROM counter WHERE day < ? AND lane != ?",day,lane);
    // No await between read/write, so admissions in a single object are serialized.
    save(lane,global);save(key,local);
    return new Response(null,{status:204});
  }
}
const blockedUntil=new Map();
async function sourceKey(env,req) {
  // Existing private Worker secret derives a short-lived source pseudonym; it never
  // leaves the Worker. Separate service secrets naturally isolate the two Workers.
  const secret=env.GEMINI_API_KEY||env.VAPID_PRIVATE_JWK||env.STATS_KEY;
  if(!secret)throw Error("missing limiter secret");
  const enc=new TextEncoder(), key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const bytes=new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode("forge-rate:"+Math.floor(Date.now()/DAY)+":"+clientKey(req))));
  return [...bytes].map(b=>b.toString(16).padStart(2,"0")).join("");
}
export async function globalTake(env,lane,req) {
  try {
    const ns=env.GLOBAL_LIMITER;
    if(!ns)return 503;
    // Edge-local rejection prevents repeated DO requests during known global cooldown.
    // Cloudflare regional binding is a cheap front-door guard even across isolates.
    if((blockedUntil.get(lane)||0)>Date.now())return 429;
    if(env.EDGE_PRECHECK&&!(await env.EDGE_PRECHECK.limit({key:lane})).success)return 429;
    const source=await sourceKey(env,req);
    const r=await ns.get(ns.idFromName(lane)).fetch("https://limit.internal/"+lane+"?source="+source);
    const wait=Number(r.headers.get("X-Global-Wait"));
    if(r.status===429&&Number.isFinite(wait)&&wait>0)blockedUntil.set(lane,Date.now()+Math.min(wait,DAY));
    return r.status===204?0:r.status===429?429:503;
  }catch{return 503;}
}
export class BodyError extends Error {
  constructor(status) { super("request body"); this.status = status; }
}
// Check both declared and actual UTF-8 bytes, not JS character count. Never buffer more
// than the configured maximum; cancel the stream as soon as the cap is crossed.
export async function boundedText(req, max) {
  const size = req.headers.get("Content-Length");
  if (size !== null && (!/^\d+$/.test(size) || Number(size) > max)) {
    if (req.body) void req.body.cancel().catch(() => {});
    throw new BodyError(413);
  }
  if (!req.body) return "";
  const reader = req.body.getReader(), chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > max) {
        void reader.cancel().catch(() => {});
        throw new BodyError(413);
      }
      chunks.push(value);
    }
    const all = new Uint8Array(bytes);
    let offset = 0;
    for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.byteLength; }
    return new TextDecoder("utf-8", {fatal:true}).decode(all);
  } catch(e) { if (e instanceof BodyError) throw e; throw new BodyError(400); }
  finally { reader.releaseLock(); }
}
export async function boundedJSON(req, max) {
  const raw = await boundedText(req, max);
  try { return JSON.parse(raw); } catch { throw new BodyError(400); }
}

// Rate-limit key for a client. An IPv6 host usually owns a whole /64 and can change address at
// will, so IPv6 is counted per /64; IPv4 per address.
export function clientKey(req) {
  const ip = req.headers.get("CF-Connecting-IP") || "unknown";
  if (ip.indexOf(":") < 0) return ip;
  const [head, tail] = ip.split("::");
  const a = head ? head.split(":") : [], b = tail != null && tail !== "" ? tail.split(":") : [];
  const full = tail != null ? a.concat(Array(8 - a.length - b.length).fill("0"), b) : a;
  return full.slice(0, 4).map((g) => (parseInt(g, 16) || 0).toString(16)).join(":");
}

