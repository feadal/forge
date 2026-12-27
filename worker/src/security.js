// No customer data is stored in this limiter: only bounded request timestamps/counts.
// Each lane points to one SQLite-backed Durable Object, independent of edge location.
const LIMITS = Object.freeze({
  ask: [9, 0], ping: [60, 2000], login: [20, 0],
  restKey: [60, 0], restTimer: [300, 0],
});
export class GlobalLimiter {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS counter (lane TEXT PRIMARY KEY, times TEXT NOT NULL, day INTEGER NOT NULL, n INTEGER NOT NULL)");
  }
  fetch(req) {
    const lane = new URL(req.url).pathname.slice(1);
    if (!Object.hasOwn(LIMITS, lane)) return new Response(null, {status: 404});
    const [max, daily] = LIMITS[lane], now = Date.now(), day = Math.floor(now / 86400000);
    // No await between read and write: serialized in the single object. Persist on each
    // admission, including across object eviction or deployment; denied calls do not write.
    const row = this.sql.exec("SELECT times, day, n FROM counter WHERE lane = ?", lane).toArray()[0];
    const times = row ? JSON.parse(row.times).filter(t => t > now - 60000) : [];
    const n = row?.day === day ? row.n : 0;
    if (times.length >= max || (daily && n >= daily)) return new Response(null, {status:429});
    times.push(now);
    this.sql.exec("INSERT INTO counter VALUES (?, ?, ?, ?) ON CONFLICT(lane) DO UPDATE SET times=excluded.times, day=excluded.day, n=excluded.n",
      lane, JSON.stringify(times), day, daily ? n + 1 : 0);
    return new Response(null, {status:204});
  }
}
export async function globalTake(env, lane) {
  try {
    const ns = env.GLOBAL_LIMITER;
    if (!ns) return 503;
    const r = await ns.get(ns.idFromName(lane)).fetch("https://limit.internal/" + lane);
    return r.status === 204 ? 0 : r.status === 429 ? 429 : 503;
  } catch { return 503; } // fail closed: do not contact providers or write analytics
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

