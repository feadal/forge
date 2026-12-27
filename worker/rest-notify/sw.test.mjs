import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
const handlers={}, notices=[], focused=[];
let clients=[];
const self={registration:{scope:"https://feadal.github.io/forge/",showNotification:async(...a)=>notices.push(a)},
  clients:{matchAll:async()=>clients,openWindow:async url=>focused.push(url)},
  addEventListener:(name,fn)=>handlers[name]=fn};
vm.runInNewContext(await readFile(new URL("../../sw.js",import.meta.url),"utf8"),{self,URL});
async function fire(name,data={}){let done;handlers[name]({...data,waitUntil:p=>{done=p;}});await done;}
await fire("push");assert.equal(notices[0][1].silent,false);assert.equal(notices[0][1].tag,"forge-rest");
clients=[{url:"https://feadal.github.io/forge/",visibilityState:"visible",focus:async()=>focused.push("focused")}];
await fire("push");assert.equal(notices[1][1].silent,true);
let closed=false;await fire("notificationclick",{notification:{close:()=>{closed=true;}}});assert(closed);assert.equal(focused[0],"focused");
clients=[];await fire("notificationclick",{notification:{close(){}}});assert.equal(focused[1],"https://feadal.github.io/forge/");
console.log("Passed: background notification, foreground silent, focus/open application.");
