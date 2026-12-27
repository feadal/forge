import vm from "node:vm";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const scope="https://feadal.github.io/forge/", events={}, stores=new Map(), deleted=[], writes=[];
let responseURL=scope, networkOK=true;
function get(url,kind="navigate",headers={}){
  return {url,method:"GET",mode:kind,headers:new Headers(headers)};
}
const cacheFor=name=>{
  if(!stores.has(name))stores.set(name,new Set());
  const paths=stores.get(name);
  return {keys:async()=>[...paths].map(url=>({url})),
    delete:async req=>paths.delete(req.url),
    match:async()=>null,
    put:async(req)=>{writes.push(typeof req==="string"?req:req.url);}};
};
const caches={open:async n=>cacheFor(n),keys:async()=>[...stores.keys()],delete:async n=>{deleted.push(n);return stores.delete(n);}};
const self={registration:{scope},clients:{claim(){return Promise.resolve();}},skipWaiting(){return Promise.resolve();},addEventListener:(e,f)=>events[e]=f};
const fetch=async req=>({ok:networkOK,status:networkOK?200:404,redirected:false,type:"basic",url:responseURL,headers:new Headers({"Content-Type":"text/html"}),clone(){return this;}});
vm.runInNewContext(await readFile("sw.js","utf8"),{URL,Request,Headers,self,caches,fetch,setTimeout:(fn)=>setTimeout(fn,10)});
function fire(req){let result;events.fetch({request:req,respondWith:p=>result=p});return result;}
for(const req of [get("https://example.test/"),get("https://feadal.github.io/other/"),get(scope+"guides/v32/ohp.mp4","cors"),get(scope+"unlisted.json","cors"),get(scope+"index.html","cors"),get(scope+"icon.svg?bad=1","cors"),get(scope+"icon-192.png","cors",{Range:"bytes=0-1"})])assert.equal(fire(req),undefined);
assert(await fire(get(scope+"?x=1")));assert.equal(writes.length,0);
responseURL="https://example.test/";assert(await fire(get(scope)));assert.equal(writes.length,0);
responseURL=scope;assert(await fire(get(scope)));assert.deepEqual(writes,[scope+"index.html"]);
stores.set("forge-guides-v32",new Set([scope+"guides/v32/ohp.mp4"]));
stores.set("forge-v28",new Set([scope,scope+"index.html","https://feadal.github.io/other/"]));
stores.set("forge-other-app",new Set([scope+"index.html"]));
stores.set("forge-shell:/other/:v1",new Set(["https://feadal.github.io/other/"]));
stores.set("forge-shell:/forge/:v28",new Set([scope]));
let done;events.activate({waitUntil:p=>done=p});await done;
assert.deepEqual([...stores.get("forge-v28")],["https://feadal.github.io/other/"]);
assert.deepEqual(deleted,["forge-shell:/forge/:v28"]);
assert(stores.has("forge-guides-v32")&&stores.has("forge-other-app")&&stores.has("forge-shell:/other/:v1"));
console.log("Passed: service worker exact origin/scope, query/range exclusion, redirect response rejection, old cache isolation and offline guide preservation.");
