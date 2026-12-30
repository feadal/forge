(function(){
"use strict";
var KEY="forge_v2";
/* GUIDE_PLAYER */
var NB=" ";
// The «Спросить» proxy (worker/). Empty hides the feature.
var ASK_URL=window.FORGE_ASK_URL||"https://forge-ask.feadal.workers.dev/";

/* ---------- state ---------- */

function fresh(){
  return {v:2, step:"welcome", draft:{}, wq:0, edit:null, rerun:false,
    profile:null, program:null, swaps:{}, nutrition:null, nutI:0,
    log:{}, past:[], cycle:1, sessions:[], week:1, day:0, focus:null, session:null, rest:null, summary:null, undo:null,
    restCfg:{comp:150, iso:90, warm:60}, restEx:{}, tab:"train", theme:"auto", ask:"on", askOk:false,
    uid:null, seen:null, rerunFrom:null, restPushEnabled:false, restPushToken:null, restPushRev:0, restPushServerEnd:null, restPushCancelPending:false};
}
var mem=null, storageOk=true;
function load(){
  var r;
  try{ r=localStorage.getItem(KEY); }catch(e){ storageOk=false; return mem; }
  if(!r) return mem;
  try{ return JSON.parse(r); }
  // Damaged data is not a storage problem: keep a copy aside and start clean, saving as usual.
  catch(e){ try{ localStorage.setItem(KEY+"_broken", r); }catch(e2){} return null; }
}
// Compare revisions while holding the same lock in all tabs. Only the latest
// snapshot in a burst needs writing. A stale snapshot never becomes the baseline.
var queued=null, writing=false, resetPending=false, conflictTimer;
function storedState(){
  var raw=localStorage.getItem(KEY);
  try{ return JSON.parse(raw); }catch(e){ return null; }
}
function adoptState(next, conflict){
  var reset=!next || next.resetId!==S.resetId;
  var tab=S.tab, editing=pad && pad.dirty;
  closeSheet(true);
  S=normalize(next || fresh());
  if(reset){
    clearChatData(); go("");
    try{ sessionStorage.removeItem(KEY+"_tab"); }catch(e){}
  }else if(S.step==="app") S.tab=tab;
  if(!S.session)dropAwake();
  pushGen++; pushInflight=false; pushTestEnd=null;
  pushWantedEnd=S.restPushServerEnd||null; pushSynced=!S.restPushCancelPending;
  applyTheme(); render();
  if((conflict || editing) && !reset){
    var t=$("toast");
    clearTimeout(conflictTimer);
    t.textContent="Данные изменились в другом окне. Проверь последнюю запись и повтори ввод.";
    t.className="is-show is-sticky";
    conflictTimer=setTimeout(function(){ if(storageOk)t.className=""; },6500);
  }
}
function refreshState(){
  if(!storageOk || writing)return;
  var next;
  try{ next=storedState(); }catch(e){ return; }
  if(next?.rev!==S.rev || next?.resetId!==S.resetId)adoptState(next,false);
}
// WebKit can grant a Web Lock before a different process sees the latest
// localStorage change. A transactional revision marker closes that gap.
// The journal itself stays exclusively in forge_v2, never in IndexedDB.
var revisionDB;
function openRevisionDB(){
  if(!revisionDB)revisionDB=new Promise(function(resolve,reject){
    var req=indexedDB.open(KEY+"_sync",1);
    req.onupgradeneeded=function(){ req.result.createObjectStore("revision"); };
    req.onsuccess=function(){
      var db=req.result;
      db.onversionchange=function(){ db.close(); revisionDB=null; };
      resolve(db);
    };
    req.onerror=req.onblocked=reject;
  });
  return revisionDB;
}
async function serializeSave(){
  try{
    var db=await openRevisionDB();
    await new Promise(function(resolve,reject){
      var tx=db.transaction("revision","readwrite"), store=tx.objectStore("revision");
      var req=store.get(KEY);
      tx.oncomplete=resolve;
      tx.onabort=reject;
      req.onsuccess=function(){ commitState(store,req.result); };
    });
  }catch(e){
    // Private mode and restricted storage may only support localStorage.
    if(writing)commitState();
  }
}
function commitState(store,marker){
  var draft=JSON.parse(queued), reset=resetPending;
  queued=null; writing=false; resetPending=false;
  try{
    var current=storedState();
    var consumed=S.rev && marker?.previous===S.rev;
    if(!reset && (consumed || current?.rev!==S.rev || current?.resetId!==S.resetId)){
      adoptState(current,true);
      return;
    }
    draft.rev=newId();
    localStorage.setItem(KEY,JSON.stringify(draft));
    S.rev=draft.rev;
    if(store)store.put({previous:current?.rev},KEY);
  }catch(e){ mem=S; if(storageOk){ storageOk=false; storageWarning(); } }
}
function save(skipPush){
  queued=JSON.stringify(S);
  if(!writing){
    writing=true;
    if(navigator.locks)navigator.locks.request(KEY,serializeSave).catch(function(){ if(writing)commitState(); });
    else serializeSave();
  }
  if(!skipPush && typeof pushSynced==="boolean")syncRestPush(false);
}
// Navigation is private to the tab and cannot overwrite a workout.
function selectTab(tab){
  S.tab=tab;
  try{ sessionStorage.setItem(KEY+"_tab",tab); }catch(e){}
}
// Theme: "auto" follows the phone; "light" or "dark" pins it. The page head applies it before first paint.
var THEME_BAR={light:"#F7F8FA", dark:"#0E1116"};
function applyTheme(){
  var t=S.theme==="light" || S.theme==="dark" ? S.theme : null, root=document.documentElement;
  if(t) root.setAttribute("data-theme", t); else root.removeAttribute("data-theme");
  var metas=document.querySelectorAll('meta[name="theme-color"]');
  for(var i=0;i<metas.length;i++){
    var dark=/dark/.test(metas[i].getAttribute("media")||"");
    metas[i].setAttribute("content", THEME_BAR[t || (dark ? "dark" : "light")]);
  }
}
// Without storage everything is lost on close, so say it and keep saying it.
function storageWarning(){
  var t=document.getElementById("toast"); if(!t) return;
  t.textContent="Данные не сохраняются. Разреши сайтам хранить данные в настройках Safari.";
  t.className="is-show is-sticky";
}
function normalize(s){
  var f=fresh();
  for(var k in f) if(s[k]===undefined) s[k]=f[k];
  if(!s.swaps||typeof s.swaps!=="object"||Array.isArray(s.swaps)) s.swaps={};
  ["comp","iso","warm"].forEach(function(k){ if(typeof s.restCfg[k]!=="number") s.restCfg[k]=f.restCfg[k]; });
  return s;
}
var S=normalize(load()||fresh());
try{
  var savedTab=sessionStorage.getItem(KEY+"_tab");
  if(S.step==="app" && ["train","food","progress"].includes(savedTab))S.tab=savedTab;
}catch(e){}
window.addEventListener("storage",function(e){ if(e.key===KEY || e.key===null)refreshState(); });
window.addEventListener("pageshow",refreshState);
document.addEventListener("visibilitychange",function(){ if(!document.hidden)refreshState(); });

/* ---------- small helpers ---------- */

// Screen readers only announce changes to a live region that already exists, and #app is rebuilt
// on every render, so announcements go through one region kept outside it.
var liveEl=null;
function announce(text){
  if(!liveEl) return;
  liveEl.textContent="";
  setTimeout(function(){ liveEl.textContent=text; }, 60);
}

function $(id){ return document.getElementById(id); }
function h(tag, props){
  var e=document.createElement(tag);
  if(props) for(var k in props){
    var v=props[k];
    if(v==null || v===false) continue;
    if(k==="class") e.className=v;
    else if(k==="html") e.innerHTML=v;
    else if(k.slice(0,2)==="on") e[k]=v;
    else e.setAttribute(k, v===true ? "" : v);
  }
  for(var i=2;i<arguments.length;i++) put(e, arguments[i]);
  return e;
}
function put(e, c){
  if(c==null || c===false) return;
  if(Array.isArray(c)) c.forEach(function(x){ put(e,x); });
  else if(typeof c==="object") e.appendChild(c);
  else e.appendChild(document.createTextNode(String(c)));
}
function num(v){ if(v==null || v==="") return null; var n=parseFloat(String(v).replace(",",".")); return isFinite(n) ? n : null; }
function fmt(n){ if(n==null) return ""; return String(Math.round(n*100)/100).replace(".",","); }
function kg(n){ return fmt(n)+NB+"кг"; }
function big(n){ return Math.round(n).toLocaleString("ru-RU").replace(/\s/g, NB); }
function plural(n, one, few, many){
  var a=Math.abs(n)%100, b=a%10;
  if(a>10 && a<20) return many;
  if(b===1) return one;
  if(b>=2 && b<=4) return few;
  return many;
}
function mmss(sec){ sec=Math.max(0,Math.round(sec)); var m=Math.floor(sec/60), s=sec%60; return m+":"+(s<10?"0":"")+s; }
function clock(ms){
  var t=Math.max(0,Math.floor(ms/1000)), hh=Math.floor(t/3600), m=Math.floor(t%3600/60), s=t%60;
  return hh ? hh+":"+(m<10?"0":"")+m+":"+(s<10?"0":"")+s : m+":"+(s<10?"0":"")+s;
}
function restLabel(sec){ if(!sec) return "без отдыха"; return sec<60 ? sec+NB+"с" : mmss(sec); }
// Added weight on a bodyweight move reads «+5 × 8».
function setXR(w, r, x){
  if(!(w>0)) return r!=null ? r+NB+"повт." : "—";
  return (x && eqFor(x)==="bw" ? "+" : "")+fmt(w)+NB+"×"+NB+(r!=null ? r : "—");
}
var MONTHS=["янв","фев","мар","апр","мая","июн","июл","авг","сен","окт","ноя","дек"];
function dayLabel(ts){
  var d=new Date(ts), now=new Date();
  var a=new Date(d.getFullYear(),d.getMonth(),d.getDate()), b=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  var diff=Math.round((b-a)/864e5);
  if(diff===0) return "Сегодня";
  if(diff===1) return "Вчера";
  return d.getDate()+NB+MONTHS[d.getMonth()]+(d.getFullYear()!==now.getFullYear() ? " "+d.getFullYear() : "");
}

function esc(s){ return String(s==null?"":s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function reduceMotion(){ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } }

// One custom set: 24 viewBox, round caps. Glyphs and marks get their stroke width from CSS.
var ICON={
  gear:'<path d="M9.59 5L10.17 2.58L13.83 2.58L14.41 5L15.24 5.35L17.37 4.04L19.96 6.63L18.65 8.76L19 9.59L21.42 10.17L21.42 13.83L19 14.41L18.65 15.24L19.96 17.37L17.37 19.96L15.24 18.65L14.41 19L13.83 21.42L10.17 21.42L9.59 19L8.76 18.65L6.63 19.96L4.04 17.37L5.35 15.24L5 14.41L2.58 13.83L2.58 10.17L5 9.59L5.35 8.76L4.04 6.63L6.63 4.04L8.76 5.35Z"/><circle cx="12" cy="12" r="3"/>',
  next:'<path d="M9.5 6.5 15 12l-5.5 5.5"/>',
  back:'<path d="M14.5 6.5 9 12l5.5 5.5"/>',
  down:'<path d="M6.5 9.5 12 15l5.5-5.5"/>',
  again:'<path d="M5 13a7 7 0 1 0 2.2-5.1"/><path d="M6.6 4.2 7.2 7.9l3.7-.6"/>',
  tick:'<path d="M5.5 12.5 10 17l8.5-9.5"/>',
  del:'<path d="M9 5.5h10.5A1.5 1.5 0 0 1 21 7v10a1.5 1.5 0 0 1-1.5 1.5H9L3.5 12z"/><path d="m11.8 9.5 5 5M16.8 9.5l-5 5"/>',
  bar:'<path d="M2.5 12h2.5M19 12h2.5M10.3 12h3.4"/><rect x="5" y="6" width="2.6" height="12" rx="1.1"/><rect x="16.4" y="6" width="2.6" height="12" rx="1.1"/><rect x="8.6" y="8.5" width="1.7" height="7" rx=".85"/><rect x="13.7" y="8.5" width="1.7" height="7" rx=".85"/>',
  barOn:'<g fill="currentColor" stroke="none"><rect x="1.5" y="11" width="21" height="2" rx="1"/><rect x="4.5" y="5.5" width="3.2" height="13" rx="1.2"/><rect x="16.3" y="5.5" width="3.2" height="13" rx="1.2"/><rect x="8.4" y="8" width="2" height="8" rx="1"/><rect x="13.6" y="8" width="2" height="8" rx="1"/></g>',
  bowl:'<path d="M3.5 12h17a8.5 8.5 0 0 1-17 0Z"/><path d="M9.5 4.5c-1 1.2-1 2.6 0 4M14.5 4.5c-1 1.2-1 2.6 0 4"/>',
  bowlOn:'<path d="M3.5 12h17a8.5 8.5 0 0 1-17 0Z" fill="currentColor"/><path d="M9.5 4.5c-1 1.2-1 2.6 0 4M14.5 4.5c-1 1.2-1 2.6 0 4"/>',
  steps:'<path d="M3.5 19.5h5v-5h5v-5h5v-5h2"/>',
  minus:'<path d="M6 12h12"/>',
  plus:'<path d="M12 6v12M6 12h12"/>',
  stepsOn:'<path d="M3.5 19.5h5v-5h5v-5h5v-5h2" stroke-width="2.6"/>',
  close:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  refresh:'<path d="M19 12a7 7 0 1 1-2.2-5.1"/><path d="M17.4 3.2 16.8 6.9l-3.7-.6"/>',
  ask:'<path d="M12 4.5c4.7 0 8 2.9 8 6.6s-3.3 6.6-8 6.6c-.9 0-1.8-.1-2.6-.3L5 19.5l1-3.4C4.7 14.9 4 13.1 4 11.1 4 7.4 7.3 4.5 12 4.5Z"/>',
  photo:'<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.4-2h5.6l1.4 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.5" r="3.5"/>',
  up:'<path d="M12 19V5.5M6.5 11 12 5.5 17.5 11"/>',
  compose:'<path d="M11.5 4.5h-5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5"/><path d="M17.6 3.9a1.7 1.7 0 0 1 2.5 2.5l-7.4 7.4-3.2.8.8-3.2z"/>'
};
function icon(name, cls){
  return h("span",{class:"ic"+(cls?" "+cls:""), "aria-hidden":"true",
    html:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+ICON[name]+'</svg>'});
}
function btn(cls, label, onclick, extra){
  var p={class:cls, type:"button", onclick:onclick};
  if(extra) for(var k in extra) p[k]=extra[k];
  return h("button", p, label);
}

/* ---------- the barbell: plates are computed from the load, not drawn by hand ---------- */

var MAX_SET_WEIGHT=500, MAX_SET_REPS=200;
var BAR_KG=20, PLATESET=[20,15,10,5,2.5,1.25];
// An entry limit is not a recommendation to lift that much; it prevents accidental
// extra digits. Historical records remain visible even if they predate these limits.
function setValueLimit(f){ return f==="w" ? MAX_SET_WEIGHT : MAX_SET_REPS; }
function validSetValue(f,v){
  if(v==null) return f==="w";
  return typeof v==="number" && Number.isFinite(v) && v>=(f==="w"?0:1) && v<=setValueLimit(f) &&
    (f==="w" || Number.isInteger(v));
}
function setValueError(f){ return f==="w" ? "Вес: от 0 до "+MAX_SET_WEIGHT+" кг." : "Повторы: от 1 до "+MAX_SET_REPS+"."; }
function clampedSetValue(f,v){ return Math.max(f==="w"?0:1,Math.min(setValueLimit(f),f==="w"?Math.round(v*100)/100:Math.round(v))); }
function validSuggestion(r){
  return r ? {w:validSetValue("w",r.w)?r.w:null, r:validSetValue("r",r.r)?r.r:null} : null;
}
// Diameter (share of height), thickness (exaggerated x2), colour step. Small plates differ in both.
var PLATE={20:{d:1,t:21,c:1}, 15:{d:1,t:17,c:2}, 10:{d:1,t:13,c:2}, 5:{d:.6,t:11,c:3}, 2.5:{d:.46,t:9,c:4}, 1.25:{d:.3,t:5,c:4}};
function isBarbell(x){ return eqFor(x)==="bb"; }
function perSide(load){
  var r=(Math.min(MAX_SET_WEIGHT,load)-BAR_KG)/2, out=[];
  if(!(r>0)) return out;
  PLATESET.forEach(function(p){ while(r>=p-1e-9){ out.push(p); r-=p; } });
  return out;
}
function barLabel(load){
  var ps=perSide(load);
  return "На грифе "+kg(load)+(ps.length && load<=MAX_SET_WEIGHT ? ": по "+ps.map(fmt).join(", ")+" с каждой стороны" : "");
}
var barUid=0;
function barSVG(load, o){
  o=o||{};
  var W=o.w||402, H=o.h||76, L=o.len||W, off=(W-L)/2, k=Math.max(.85, L/470);
  var rest=o.rest, cy=H/2, sleeve=Math.round(L*0.2), cw=6*k, out=[], uid=++barUid;
  function R(x, y, w, hh, cls, rx, extra){
    return '<rect class="'+cls+'" x="'+x.toFixed(2)+'" y="'+y.toFixed(2)+'" width="'+Math.max(0,w).toFixed(2)+'" height="'+hh.toFixed(2)+'" rx="'+(rx||0).toFixed(2)+'"'+(extra||"")+'/>';
  }
  if(rest!=null) out.push('<defs><pattern id="knurl'+uid+'" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'+
    '<rect class="b-knurl" width="3.4" height="3.4"/><rect class="b-knurl-line" width="1.1" height="3.4"/><rect class="b-knurl-line" width="3.4" height="1.1"/></pattern></defs>');
  var sh=H*0.16;
  out.push(R(off, cy-sh/2, sleeve, sh, "b-chrome", sh/2), R(off+L-sleeve, cy-sh/2, sleeve, sh, "b-chrome", sh/2));
  var x0=off+sleeve+cw, x1=off+L-sleeve-cw;
  if(rest==null) out.push(R(x0, cy-2.25, x1-x0, 4.5, "b-steel", 0));
  else {
    var t=11, frac=Math.max(0, Math.min(1, rest));
    out.push(R(x0, cy-t/2, x1-x0, t, "b-spent", 2.5));
    out.push(R(x0, cy-t/2, (x1-x0)*frac, t, "b-knurl-fill", 2.5, ' fill="url(#knurl'+uid+')" data-x0="'+x0.toFixed(2)+'" data-span="'+(x1-x0).toFixed(2)+'"'));
  }
  var ch=H*0.34;
  out.push(R(off+sleeve, cy-ch/2, cw, ch, "b-collar", 1.5), R(off+L-sleeve-cw, cy-ch/2, cw, ch, "b-collar", 1.5));
  var plates=perSide(load), n=plates.length, xl=off+sleeve-1, xr=off+L-sleeve+1;
  plates.forEach(function(p, i){
    var P=PLATE[p], ph=H*P.d, tt=P.t*k, rx=Math.min(3, tt/4);
    [[xl-tt, -1], [xr, 1]].forEach(function(s){
      out.push('<g class="plate" style="--i:'+i+';--o:'+(n-1-i)+';--s:'+s[1]+'">'+
        R(s[0], cy-ph/2, tt, ph, "b-plate b-p"+P.c, rx)+
        R(s[0]+tt*0.18, cy-ph/2+3, Math.max(1.2, tt*0.12), ph-6, "b-glint", 0.6)+'</g>');
    });
    xl-=tt+1; xr+=tt+1;
  });
  var kh=H*0.26, kw=8*k;
  if(n) out.push('<g class="plate lock" style="--i:'+n+';--o:0;--s:-1">'+R(xl-kw, cy-kh/2, kw, kh, "b-collar", 2)+'</g>',
                 '<g class="plate lock" style="--i:'+n+';--o:0;--s:1">'+R(xr, cy-kh/2, kw, kh, "b-collar", 2)+'</g>');
  var a11y=o.label==="" ? 'aria-hidden="true"' : 'role="img" aria-label="'+esc(o.label!=null ? o.label : barLabel(load))+'"';
  return '<svg class="bar-art'+(o.cls?" "+o.cls:"")+'" viewBox="0 0 '+W+' '+H+'" '+a11y+'>'+out.join("")+'</svg>';
}

// Every load gets a picture: the bar with its plates, a dumbbell, a pinned weight stack, a plate on a belt.
// The equipment this lifter will use: the first one in the exercise's list that the gym has.
function eqFor(x){
  var list=x && x.eq || [], have=S.profile && S.profile.equipment || [];
  for(var i=0;i<list.length;i++) if(have.indexOf(list[i])>=0) return list[i];
  return list[0] || "";
}
function loadKind(x){ var e=eqFor(x); return e==="bb" ? "bar" : e==="db" ? "db" : e==="kb" ? "kb" : (e==="cable" || e==="machine") ? "stack" : e==="bw" ? "bw" : ""; }
// What the weight field means when it is not obvious: a short caption under the field,
// the full name for screen readers, and the keypad's longer line.
var WEIGHT_NOTE={db:{short:"Одна гантель", name:"Вес одной гантели", long:"Вес одной гантели"},
  kb:{short:"Одна гиря", name:"Вес одной гири", long:"Вес одной гири; для односторонних движений повторы на каждую сторону"},
  bw:{short:"Доп. вес", name:"Дополнительный вес", long:"Только дополнительный вес, без него оставь пустым"}};
function weightStep(x){ return loadKind(x)==="kb" ? 2 : 2.5; }
function weightNote(x, form){ var n=WEIGHT_NOTE[loadKind(x)]; return n ? n[form||"name"] : null; }
// Pull-ups and dips lift the body too, so their estimated max counts body weight plus the extra load.
function bodyLift(x){ return !!x && loadKind(x)==="bw" && x.type==="comp"; }
function setMax(x, r){ return e1rm((r.w||0)+(bodyLift(x) && S.profile ? S.profile.weight||0 : 0), r.r); }
function loadArt(x, w, o){
  o=o||{};
  var kind=loadKind(x), ghost=w==null, cls=(o.cls||"")+(ghost?" is-ghost":"");
  if(kind==="bar") return barSVG(ghost || w<BAR_KG ? BAR_KG : w, {w:o.compact?470:402, len:o.compact?430:470, h:o.h||76, cls:"bleed "+cls, label:ghost ? "Пустой гриф" : null});
  if(kind==="db") return dumbbellSVG(ghost ? 0 : w, cls);
  if(kind==="kb") return kettlebellSVG(ghost ? 0 : w, cls);
  if(kind==="stack") return ghost || !(w>0) ? "" : stackSVG(w, cls);
  if(kind==="bw" && x && x.id==="pullup") return pullupSVG(w, cls);
  if(kind==="bw" && w>0) return beltSVG(w, cls);
  return "";
}
function dumbbellSVG(w, cls){
  var W=402, H=76, cy=H/2, c=W/2, head=Math.min(54,34+Math.sqrt(Math.max(0,w))*3.2), width=Math.min(49,31+Math.sqrt(Math.max(0,w))*2.5);
  var left=c-23-width, right=c+23, top=cy-head/2, bottom=cy+head/2, cut=Math.min(10,width*.24), out=[];
  function shape(x){return '<path d="M'+(x+cut)+' '+top+' H'+(x+width-cut)+' L'+(x+width)+' '+(top+cut)+' V'+(bottom-cut)+' L'+(x+width-cut)+' '+bottom+' H'+(x+cut)+' L'+x+' '+(bottom-cut)+' V'+(top+cut)+' Z" class="b-plate b-p1"/>';}
  out.push('<rect class="b-chrome" x="'+(c-27)+'" y="'+(cy-6)+'" width="54" height="12" rx="4"/>');
  for(var k=c-19;k<c+19;k+=4) out.push('<path d="M'+k+' '+(cy-4)+'l5 8M'+k+' '+(cy+4)+'l5 -8" class="b-steel" stroke="var(--steel-dark)" opacity=".32" stroke-width=".7"/>');
  out.push(shape(left),shape(right));
  [left,right].forEach(function(x){out.push('<path class="b-glint" d="M'+(x+cut)+' '+(top+2)+'H'+(x+width-cut)+'L'+(x+width-2)+' '+(top+cut)+'V'+(bottom-cut)+'L'+(x+width-cut)+' '+(bottom-2)+'H'+(x+width*.62)+'V'+(top+2)+'Z"/>');});
  out.push('<rect class="b-collar" x="'+(c-23)+'" y="'+(cy-8)+'" width="3" height="16" rx="1"/>','<rect class="b-collar" x="'+(c+20)+'" y="'+(cy-8)+'" width="3" height="16" rx="1"/>');
  return '<svg class="bar-art '+(cls||"")+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+(w>0 ? "Гантель "+esc(kg(w)) : "Гантель")+'">'+out.join("")+'</svg>';
}
function kettlebellSVG(w, cls){
  var W=402,H=84,c=W/2, scale=Math.min(1.08,.76+Math.sqrt(Math.max(0,w))*.046);
  return '<svg class="bar-art '+(cls||"")+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+(w>0 ? "Гиря "+esc(kg(w)) : "Гиря")+'"><g transform="translate('+c+' 76) scale('+scale+') translate(0 -68)">'+
    '<path d="M-15 28L-20 13Q-22 4 -12 3H12Q22 4 20 13L15 28" fill="none" stroke="var(--steel-dark)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>'+
    '<path class="b-plate b-p1" d="M-15 24Q-24 27 -29 38Q-34 51 -26 61Q-21 68 -13 68H13Q21 68 26 61Q34 51 29 38Q24 27 15 24Z"/>'+
    '<path class="b-glint" d="M-16 29Q-24 34 -26 44Q-27 53 -23 58L-19 57Q-22 49 -20 40Q-18 34 -12 30Z"/>'+
    '<rect class="b-collar" x="-14" y="66" width="28" height="3" rx="1.5"/></g></svg>';
}
function pullupSVG(w, cls){
  return '<svg class="bar-art '+(cls||"")+'" viewBox="0 0 320 74" role="img" aria-label="Навесной турник с широким хватом"><g stroke-linecap="round" stroke-linejoin="round"><rect x="101" y="6" width="10" height="46" rx="2.5" class="b-chrome"/><rect x="195" y="6" width="10" height="46" rx="2.5" class="b-chrome"/><g class="b-collar"><circle cx="106" cy="12" r="1.8"/><circle cx="106" cy="46" r="1.8"/><circle cx="200" cy="12" r="1.8"/><circle cx="200" cy="46" r="1.8"/></g><path d="M108 16L128 38M202 16L222 38" stroke="var(--steel-dark)" stroke-width="5.5" fill="none"/><path d="M108 43L128 38M202 43L222 38" stroke="var(--steel)" stroke-width="4" fill="none"/><path d="M53 51L85 38H248L279 51" stroke="var(--steel-dark)" stroke-width="6.5" fill="none"/><path d="M53 51L80 40M253 40L279 51" stroke="var(--plate-1)" stroke-width="9.5" fill="none"/><path d="M85 36.2H247" stroke="var(--steel)" stroke-width="1.5" opacity=".8" fill="none"/></g></svg>';
}
function stackSVG(w, cls){
  var W=402, H=104, c=W/2, n=12, step=5, on=w>0 ? Math.min(n, Math.max(1, Math.round(w/step))) : 0, out=[];
  out.push('<rect class="b-chrome" x="'+(c-2)+'" y="0" width="4" height="'+H+'" rx="2"/>');
  for(var i=0;i<n;i++){
    var y=6+i*8;
    out.push('<rect class="'+(i<on ? "b-plate b-p1" : "b-slab")+'" x="'+(c-44)+'" y="'+y+'" width="88" height="6" rx="2"/>');
  }
  if(on){ var py=6+(on-1)*8+3; out.push('<rect class="b-pin" x="'+(c+44)+'" y="'+(py-1.5)+'" width="26" height="3" rx="1.5"/><circle class="b-pin" cx="'+(c+72)+'" cy="'+py+'" r="4"/>'); }
  return '<svg class="bar-art stack-art '+(cls||"")+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+(w>0 ? "Стек на "+esc(kg(w)) : "Стек")+'">'+out.join("")+'</svg>';
}
function chain(c, len){
  var out="", y=0;
  while(y+8<=len){ out+='<rect class="b-steel" x="'+(c-2)+'" y="'+y+'" width="4" height="7" rx="2"/>'; y+=8; }
  return out;
}
function beltSVG(w, cls){
  var W=402, H=76, c=W/2, d=Math.min(56, 34+w*1.6);
  return '<svg class="bar-art '+(cls||"")+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Дополнительный вес '+esc(kg(w))+'">'+
    chain(c, H-d-2)+
    '<g class="plate" style="--i:0;--o:0;--s:1"><circle class="b-plate b-p4" cx="'+c+'" cy="'+(H-d/2-2)+'" r="'+(d/2)+'"/>'+
    '<circle class="b-plate b-p3" cx="'+c+'" cy="'+(H-d/2-2)+'" r="'+(d/2-5)+'"/>'+
    '<circle class="b-ground" cx="'+c+'" cy="'+(H-d/2-2)+'" r="5"/></g></svg>';
}

/* ---------- device: haptics, sound, screen ---------- */

function buzz(p){ try{ if(navigator.vibrate) navigator.vibrate(p); }catch(e){} }
var audio=null;
function unlockAudio(){
  try{
    if(!audio){
      var C=window.AudioContext||window.webkitAudioContext; if(!C) return;
      audio=new C();
      var b=audio.createBuffer(1,1,22050), s=audio.createBufferSource();
      s.buffer=b; s.connect(audio.destination); s.start(0);
    }
    if(audio.state==="suspended") audio.resume();
  }catch(e){}
}
function chime(){
  if(!audio) return;
  try{
    if(audio.state==="suspended") audio.resume();
    var t=audio.currentTime;
    [[0,784],[0.16,1047]].forEach(function(n){
      var o=audio.createOscillator(), g=audio.createGain();
      o.type="sine"; o.frequency.value=n[1];
      g.gain.setValueAtTime(0.0001,t+n[0]);
      g.gain.exponentialRampToValueAtTime(0.18,t+n[0]+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001,t+n[0]+0.38);
      o.connect(g); g.connect(audio.destination); o.start(t+n[0]); o.stop(t+n[0]+0.42);
    });
  }catch(e){}
}
var wakeLock=null;
function keepAwake(){
  try{
    if(navigator.wakeLock && !wakeLock){
      navigator.wakeLock.request("screen").then(function(l){
        wakeLock=l;
        if(l.addEventListener) l.addEventListener("release",function(){ wakeLock=null; });
      }).catch(function(){});
    }
  }catch(e){}
}
function dropAwake(){ try{ if(wakeLock && wakeLock.release) wakeLock.release(); }catch(e){} wakeLock=null; }

/* ---------- optional Web Push rest alert (server stores only a temporary endpoint + deadline) ---------- */
var REST_PUSH_URL=window.FORGE_REST_PUSH_URL||"https://forge-rest.feadal.workers.dev";
var pushWantedEnd=S.restPushServerEnd||null, pushSynced=!(S.restPushServerEnd||S.restPushCancelPending), pushInflight=false, pushGen=0, pushRetryAt=0, pushTestEnd=null, pushStatus="", pushEnabling=false;
function pushSupported(){return !!(window.isSecureContext && "Notification" in window && "PushManager" in window && navigator.serviceWorker);}
function pushAvailable(){return pushSupported() && Notification.permission==="granted";}
function pushBytes(b64){return Uint8Array.from(atob(b64.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(b64.length/4)*4,"=")),function(c){return c.charCodeAt(0);});}
function pushToken(){var a=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode.apply(null,a)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
function pushReg(){
  return Promise.race([navigator.serviceWorker.ready,new Promise(function(_,reject){setTimeout(function(){reject(Error("sw"));},8000);})]);
}
function pushRequest(path,body){
  return fetch(REST_PUSH_URL+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{}),keepalive:true,signal:window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(8000):undefined})
    .then(function(r){if(!r.ok)throw Error("server");return r.json();});
}
function pushStatusText(){
  if(!pushSupported())return "Для фонового сигнала на iPhone открой FORGE с экрана «Домой» (iOS 16.4+).";
  if(Notification.permission==="denied")return "Разреши уведомления FORGE в системных настройках.";
  return pushStatus||(S.restPushEnabled?"Разрешены. Нужен интернет; звук зависит от настроек телефона.":"Оповещение при свёрнутом приложении или заблокированном экране.");
}
function setPushStatus(t){
  pushStatus=t;
  document.querySelectorAll(".rest-push-status").forEach(function(e){e.textContent=pushStatusText();});
}
function pushRevision(){
  S.restPushRev=Math.max(Date.now(),(S.restPushRev||0)+1);save(true);return S.restPushRev;
}
function postRestTimer(end,token,rev){
  if(end==null)return pushRequest("/timer",{token:token,rev:rev,delay:null});
  return pushReg().then(function(reg){return reg.pushManager.getSubscription();}).then(function(sub){
    if(!sub)throw Error("subscription");
    var delay=end-Date.now();if(delay<0)throw Error("expired");
    return pushRequest("/timer",{token:token,rev:rev,delay:delay,endpoint:sub.endpoint});
  });
}
function syncRestPush(force){
  if(!S.restPushEnabled || !S.restPushToken)return;
  if(!pushAvailable()){setPushStatus("Фоновый сигнал не активен: нет разрешения.");return;}
  if(S.rest)pushTestEnd=null;
  var end=S.rest&&S.rest.end>Date.now()?S.rest.end:(pushTestEnd&&pushTestEnd>Date.now()?pushTestEnd:null);
  // Natural expiry is not a cancellation: the server must still be allowed to deliver its signal.
  if(end===null&&pushWantedEnd!==null&&pushWantedEnd<=Date.now()){
    pushWantedEnd=null;pushSynced=true;pushInflight=false;pushGen++;S.restPushServerEnd=null;S.restPushCancelPending=false;save(true);return;
  }
  if(end!==pushWantedEnd){pushWantedEnd=end;pushSynced=false;pushInflight=false;pushRetryAt=0;pushGen++;}
  if(pushSynced||pushInflight||(!force&&Date.now()<pushRetryAt))return;
  if(navigator.onLine===false){setPushStatus("Нет сети: фоновый сигнал не подтверждён.");return;}
  S.restPushServerEnd=end;S.restPushCancelPending=end===null;
  var gen=++pushGen, token=S.restPushToken, rev=pushRevision();
  pushInflight=true;
  setPushStatus(end?"Запланирую фоновый сигнал…":"Отменяю фоновый сигнал…");
  postRestTimer(end,token,rev).then(function(){
    if(gen!==pushGen)return;pushInflight=false;pushSynced=true;S.restPushCancelPending=false;save(true);
    setPushStatus(end===null?"Фоновый сигнал отменён.":pushTestEnd?"Проверка через 10 секунд. Можешь свернуть FORGE.":"Фоновый сигнал запланирован.");
  },function(){
    if(gen!==pushGen)return;pushInflight=false;pushSynced=false;pushRetryAt=Date.now()+5000;
    setPushStatus("Не удалось связаться с сервером. Обычный таймер работает.");
  });
}
function enableRestPush(){
  if(!pushSupported()||pushEnabling)return;
  pushEnabling=true;setPushStatus("Запрашиваю разрешение…");
  // Must be called directly from the settings button, before any asynchronous work on iOS.
  var permissionRequest;try{permissionRequest=Notification.requestPermission();}catch(e){pushEnabling=false;setPushStatus("Не удалось запросить разрешение.");return;}
  Promise.resolve(permissionRequest).then(function(permission){
    if(permission!=="granted")throw Error("permission");
    return Promise.all([pushReg(),pushRequest("/key",{})]);
  }).then(function(v){
    var reg=v[0], key=pushBytes(v[1].publicKey);
    return reg.pushManager.getSubscription().then(function(sub){
      if(sub){
        var old=sub.options&&sub.options.applicationServerKey;
        if(!old||String(new Uint8Array(old))===String(key))return sub;
        return sub.unsubscribe().then(function(){return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});});
      }
      return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
    });
  }).then(function(){
    S.restPushToken=S.restPushToken||pushToken();S.restPushEnabled=true;pushEnabling=false;pushStatus="";save(true);
    pushWantedEnd=null;pushSynced=true;pushInflight=false;pushGen++;syncRestPush(true);render();
  },function(){
    pushEnabling=false;setPushStatus(Notification.permission==="denied"?"Уведомления запрещены. Проверь системные настройки.":"Не удалось включить фоновые уведомления. Проверь интернет и разрешение.");
  });
}
function disableRestPush(redraw){
  pushGen++;pushInflight=false;pushSynced=true;pushWantedEnd=null;pushTestEnd=null;
  var token=S.restPushToken, rev=token?pushRevision():0;
  S.restPushEnabled=false;S.restPushServerEnd=null;S.restPushCancelPending=false;pushStatus="";save(true);
  if(token)postRestTimer(null,token,rev).catch(function(){});
  if(pushSupported())pushReg().then(function(reg){return reg.pushManager.getSubscription();}).then(function(sub){if(sub)return sub.unsubscribe();}).catch(function(){});
  if(redraw!==false)render();
}
function testRestPush(){
  if(!S.restPushEnabled||!pushAvailable()||S.rest)return;
  pushTestEnd=Date.now()+10000;syncRestPush(true);
}
function restPushSettings(){
  var supported=pushSupported(), enabled=S.restPushEnabled&&pushAvailable();
  return h("div",{class:"paper-rest-notify"},
    h("div",{class:"paper-rest-notify-head"},h("b",null,"Фоновый сигнал"),h("span",{class:"paper-rest-badge"+(enabled?" is-on":"")},enabled?"Вкл":"Выкл")),
    h("p",{class:"rest-push-status","aria-live":"polite"},pushStatusText()),
    h("div",{class:"paper-rest-notify-actions"},
      (supported||S.restPushEnabled)?btn("btn btn-quiet",S.restPushEnabled?"Выключить":"Включить уведомления",S.restPushEnabled?function(){disableRestPush(true);}:enableRestPush):null,
      enabled?btn("btn btn-quiet","Проверить · 10 с",testRestPush,{disabled:!!S.rest}):null),
    h("p",{class:"fine"},"Нужен интернет. При завершении отдыха телефон покажет уведомление и воспроизведёт системный звук, если это разрешено. Без сети работает обычный таймер. На сервер передаются только адрес подписки, случайный идентификатор таймера и время сигнала."));
}
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")syncRestPush(true);});
window.addEventListener("online",function(){syncRestPush(true);});

/* ---------- program model ---------- */

var PHASES=[
  {from:1, to:2, name:"Вкатывание", rir:"3–4", text:"Меньше упражнений и подходов. Привыкаешь к весам и технике."},
  {from:3, to:4, name:"Разгон", rir:"2–3", text:"Полный объём. Добавляешь повторы и вес."},
  {from:5, to:6, name:"Пик", rir:"1–2", text:"Самые тяжёлые недели цикла."},
  {from:7, to:7, name:"Разгрузка", rir:"3–4", text:"Меньше упражнений и подходов, веса прежние. Тело восстанавливается."},
  {from:8, to:8, name:"Проверка", rir:"1–2", text:"На подход меньше, чем на пике. Сравни результаты с первыми неделями."}
];
var MAINT_PHASES=[{from:1,to:8,name:"Поддержание",rir:"2–3",text:"Стабильный объём и привычные рабочие веса все 8 недель. Не нужно повышать нагрузку или выходить на пик."}];
function isMaintenance(){return !!(S.program && S.program.meta && S.program.meta.goal==="maintain");}
function phasesForProgram(){return isMaintenance()?MAINT_PHASES:PHASES;}
function phase(w){ var phases=phasesForProgram(); for(var i=0;i<phases.length;i++) if(w>=phases[i].from && w<=phases[i].to) return phases[i]; return phases[phases.length-1]; }
function setsForWeek(base, w){ return isMaintenance()?base:(w<=2 || w>=7) ? Math.max(2, base-1) : base; }
function swapKey(w,di,slot){return w+"|"+di+"|"+slot;}
function dayExercises(di,w){
  var d=S.program.days[di];
  return d?d.exercises.map(function(base,slot){
    var saved=S.swaps[swapKey(w,di,slot)];
    return saved&&saved.base===base.id&&saved.x&&saved.x.muscle===base.muscle?saved.x:base;
  }):[];
}
function planFor(di, w){
  var list=dayExercises(di,w);
  var n=list.length;
  if(!isMaintenance() && (w<=2 || w===7)) n=Math.min(list.length, Math.max(4, Math.round(list.length*0.6)));
  return list.slice(0,n).map(function(x){ return {x:x, n:setsForWeek(x.sets,w), warm:x.type==="comp"}; });
}
function lkey(w, di, id, si){ return w+"|"+di+"|"+id+"|"+si; }
function cur(p, si){ return S.log[lkey(S.week, S.day, p.x.id, si)]; }
function isWork(r){ return r && r.done && r.t!=="w"; }
// A drop set is lighter on purpose, so it never sets the estimated max.
function isMaxSet(r){ return isWork(r) && r.t!=="d"; }
function e1rm(w, r){ return (w>0 && r>0 && r<=20) ? w*(1+r/30) : 0; }
function MUSCLE(m){ return (FORGE.MUSCLE_RU && FORGE.MUSCLE_RU[m]) || ""; }
function findExercise(id){
  // The actual selected week/day wins; then other active slots, originals,
  // and the catalogue for historical exercises removed from a program.
  var d,i, list=dayExercises(S.day,S.week);
  i=list.findIndex(x=>x.id===id);if(i>=0)return {x:list[i],di:S.day,slot:i,active:true};
  for(d=0;d<S.program.days.length;d++){
    list=dayExercises(d,S.week);i=list.findIndex(x=>x.id===id);
    if(i>=0)return {x:list[i],di:d,slot:i,active:true};
  }
  for(d=0;d<S.program.days.length;d++){
    list=S.program.days[d].exercises;i=list.findIndex(x=>x.id===id);
    if(i>=0)return {x:list[i],di:d,slot:i,active:false};
  }
  var history=Object.values(S.swaps).find(s=>s&&s.x&&s.x.id===id);
  var x=history?history.x:FORGE.exerciseById(id);
  return x?{x:x,di:-1,active:false}:null;
}
function shortSplit(name){ return String(name||"").replace(/^Сплит:\s*/,"").replace(/\s*·\s*\d+\s*дн\/нед$/,""); }
// One spelling for a split everywhere: the questionnaire's words.
function schemeName(p){
  if(!p) return "";
  if(p.scheme==="upper" && p.upperSplit) return "Только верх, грудь с "+(p.upperSplit==="bro_ant" ? "бицепсом" : "трицепсом");
  return SCHEME_RU[p.scheme]||"";
}
function splitTitle(){
  var sch=S.profile && S.profile.scheme;
  if(!S.program.meta.adapted && sch && sch!=="auto" && SCHEME_RU[sch]) return schemeName(S.profile);
  return shortSplit(S.program.meta.split).replace(/\s*×\d+$/,"")
    .replace(/Пуш\s*\/\s*Пул\s*\/\s*Ноги/,"Жим, тяга, ноги")
    .replace(/\+\s*Верх\s*\/\s*Низ/,"+ верх и низ")
    .replace(/Верх\s*\/\s*Низ/,"Верх и низ");
}

// Result of the same exercise and set done before the current week and day.
function lastResult(id, si){
  for(var w=S.week-1; w>=1; w--){
    var r=S.log[lkey(w, S.day, id, si)];
    if(r && r.done) return r;
  }
  var best=null, bt=0;
  for(var k in S.log){
    var p=k.split("|");
    if(p[2]!==id || p[3]!==String(si)) continue;
    if(+p[0]===S.week && +p[1]===S.day) continue;
    var r2=S.log[k];
    if(r2 && r2.done && (r2.at||0)>bt){ bt=r2.at||0; best=r2; }
  }
  if(!best) S.past.forEach(function(r3){ if(r3.id===id && String(r3.si)===String(si) && (r3.at||0)>bt){ bt=r3.at||0; best=r3; } });
  return best;
}
// What a set will be logged as if you just tick it: the previous set of this session, else last time.
function ghostFor(p, si){
  if(si==="w"){
    var lw=lastResult(p.x.id,"w");
    if(lw) return validSuggestion(lw);
    var first=planned(p,0);
    if(loadKind(p.x)==="bw") return {w:0, r:8};
    if(first && first.w && validSetValue("w",first.w)){
      var step=weightStep(p.x), half=Math.round(first.w*0.5/step)*step;
      return {w:isBarbell(p.x) ? Math.max(BAR_KG, half) : (half || null), r:8};
    }
    return null;
  }
  if(si>0){
    var prev=cur(p, si-1);
    if(prev && prev.done) return validSuggestion(prev);
  }
  var last=lastResult(p.x.id, si);
  return validSuggestion(last);
}
// What a not-yet-done set will be logged as: values already set on it (the finder, an edit),
// else the suggestion. toggleSet logs exactly this, so rows and previews show it too.
function planned(p, si){
  var rec=cur(p, si)||{}, g=ghostFor(p, si);
  var w=rec.w!=null ? rec.w : (g ? g.w : null), r=rec.r!=null ? rec.r : (g ? g.r : null);
  return w==null && r==null ? null : {w:w, r:r};
}
function hasHistory(id){
  for(var k in S.log){ var p=k.split("|"); if(p[2]===id && S.log[k].done) return true; }
  return S.past.some(function(r){ return r.id===id; });
}
// Every done set this exercise has, in this program and in earlier ones.
function allDone(id){
  var out=[];
  for(var k in S.log){ var q=k.split("|"); if(q[2]===id && S.log[k].done) out.push(S.log[k]); }
  return out.concat(S.past.filter(function(r){ return r.id===id; }));
}
function exProgress(p){
  var done=0;
  for(var si=0; si<p.n; si++){ var r=cur(p,si); if(r && r.done) done++; }
  return {done:done, total:p.n, complete:done>=p.n};
}
function restFor(x, kind){
  if(kind==="warm") return S.restCfg.warm;
  if(S.restEx[x.id]!=null) return S.restEx[x.id];
  return x.type==="comp" ? S.restCfg.comp : S.restCfg.iso;
}
function focusOf(plan){
  if(S.focus && plan.some(function(p){ return p.x.id===S.focus; })) return S.focus;
  for(var i=0;i<plan.length;i++) if(!exProgress(plan[i]).complete) return plan[i].x.id;
  return plan.length ? plan[plan.length-1].x.id : null;
}

/* ---------- session and rest ---------- */

function beginSession(){
  if(!S.session) S.session={start:Date.now(), week:S.week, day:S.day};
  keepAwake();
}
// A set belongs to the open session only if it was ticked after the session began:
// going back to a finished day must not count that day's old sets again.
function inSession(r){ return !!(r && r.done && S.session && (r.at||0)>=S.session.start); }
// Anything ticked in the open session, warm-ups included.
function sessionTouched(){
  var s=S.session; if(!s) return false;
  var pre=s.week+"|"+s.day+"|";
  for(var k in S.log) if(k.indexOf(pre)===0 && inSession(S.log[k])) return true;
  return false;
}
// then: what was asked. If finishing leaves nothing to save (only warm-ups), it goes on at once.
function guardSession(text, then){
  if(S.session && sessionTouched()){
    confirmSheet({title:"Идёт тренировка", text:text, ok:"Завершить тренировку", cancel:"Вернуться", onOk:function(){ askFinish(then); }});
    return true;
  }
  if(S.session){ S.session=null; S.rest=null; save(); }
  return false;
}
function sessionStats(){
  var s=S.session; if(!s) return null;
  var plan=planFor(s.day, s.week), sets=0, total=0, ton=0, ex=0;
  plan.forEach(function(p){
    total+=p.n; var any=false;
    for(var si=0; si<p.n; si++){
      var r=S.log[lkey(s.week,s.day,p.x.id,si)];
      if(inSession(r)){ sets++; any=true; if(r.t!=="w") ton+=(r.w||0)*(r.r||0); }
    }
    if(any) ex++;
  });
  return {sets:sets, total:total, left:Math.max(0,total-sets), tonnage:ton, ex:ex, ms:Date.now()-s.start};
}
var restEnter=false;
function startRest(sec, key, next){
  S.rest={end:Date.now()+sec*1000, total:sec, key:key, next:next||null};
  restEnter=true; keepAwake(); tick();
}
function stopRest(){ S.rest=null; reveal="smooth"; save(); render(); }
function restLeft(){ return S.rest ? Math.max(0, (S.rest.end-Date.now())/1000) : 0; }

var ticker=null;
function tick(){
  if(!ticker) ticker=setInterval(tick, 1000);
  if(S.rest && restLeft()<=0){
    var armed=S.restPushEnabled&&pushSynced&&pushWantedEnd===S.rest.end;
    S.rest=null; save(); if(!(armed&&document.visibilityState==="hidden"))chime(); buzz([18,60,18]); announce("Отдых окончен"); reveal="smooth"; render(); return;
  }
  var t=$("dock-rest"); if(t && S.rest) t.textContent=mmss(restLeft());
  var k=document.querySelector("#dock .b-knurl-fill");
  if(k && S.rest) k.setAttribute("width", (parseFloat(k.getAttribute("data-span"))*restLeft()/S.rest.total).toFixed(2));
  var c=$("dock-clock"); if(c && S.session) c.textContent=clock(Date.now()-S.session.start);
  if(S.rest)syncRestPush(false);
  if(!S.rest && !S.session){ clearInterval(ticker); ticker=null; }
}
document.addEventListener("visibilitychange", function(){
  if(document.visibilityState==="visible" && (S.session || S.rest)){ keepAwake(); tick(); renderDock(); }
});

// What comes after this set: shown on the rest platform, loaded onto its bar.
// Sets can be ticked out of order, so "next" is the first one still open, as the set list shows it.
function firstOpen(p){
  var wr=cur(p,"w");
  if(p.warm && !(wr && (wr.done||wr.skipped)) && !exProgress(p).done) return "w";
  for(var i=0;i<p.n;i++){ var r=cur(p,i); if(!(r && r.done)) return i; }
  return null;
}
function restNext(p, si){
  var n=firstOpen(p);
  if(n!=null){ var g=planned(p, n); return {title:n==="w" ? "Разминка" : "Подход "+(n+1), w:g?g.w:null, r:g?g.r:null, bar:isBarbell(p.x)}; }
  var plan=planFor(S.day, S.week);
  for(var i=0;i<plan.length;i++){
    var q=plan[i];
    if(q.x.id===p.x.id || exProgress(q).complete) continue;
    var s0=firstOpen(q), g2=planned(q, s0);
    return {title:q.x.name, w:g2?g2.w:null, r:g2?g2.r:null, bar:isBarbell(q.x), x:q.x};
  }
  return null;
}

// Skip is a state of the warm-up row, not a performed set. It neither starts
// a session nor charges tonnage/rest. Rest may already be running from another
// row; only its upcoming-set label needs refreshing.
function refreshRestNext(){
  if(!S.rest || !S.rest.key) return;
  var a=S.rest.key.split("|");
  if(+a[0]!==S.week || +a[1]!==S.day) return;
  var prev=planFor(S.day,S.week).find(function(q){ return q.x.id===a[2]; });
  if(prev) S.rest.next=restNext(prev,a[3]==="w"?"w":+a[3]);
}
function skipWarmup(p){
  if(busy || !p.warm) return;
  var k=lkey(S.week,S.day,p.x.id,"w"), rec=S.log[k]||{};
  if(rec.done) return;
  rec.skipped=true; rec.done=false; rec.t="w"; S.log[k]=rec;
  refreshRestNext(); save(); buzz(6); reveal="auto"; render(); announce("Разминка пропущена");
}
function restoreWarmup(p){
  if(busy) return;
  var k=lkey(S.week,S.day,p.x.id,"w"), rec=S.log[k];
  if(!rec || !rec.skipped || rec.done) return;
  delete rec.skipped; S.log[k]=rec;
  refreshRestNext(); save(); reveal="auto"; render(); announce("Разминка восстановлена");
}

var busy=false;
function markDone(p, si, w, r){
  if(busy) return;
  var bad=!validSetValue("w",w)?"w":!validSetValue("r",r)?"r":null;
  if(bad){ openPad(p,si,bad); pad.err=setValueError(bad); renderSheet(); return; }
  var art=document.querySelector(".act .bar-art");
  if(art && !reduceMotion()){
    busy=true; art.classList.add("unload");
    setTimeout(function(){ busy=false; commitDone(p, si, w, r); }, 260);
    return;
  }
  commitDone(p, si, w, r);
}
function commitDone(p, si, w, r){
  var k=lkey(S.week, S.day, p.x.id, si);
  var rec=S.log[k]||{};
  beginSession();
  rec.w=w; rec.r=r; rec.done=true; rec.at=Date.now(); delete rec.skipped;
  if(si==="w") rec.t="w";
  S.log[k]=rec;
  buzz(14); unlockAudio();
  if(exProgress(p).complete){
    var nxt=planFor(S.day, S.week).filter(function(q){ return !exProgress(q).complete; })[0];
    S.focus=nxt ? nxt.x.id : p.x.id;
  }
  // Rest only if the day still has an open set, counting sets ticked before this session too.
  var sec=si==="w" ? restFor(p.x,"warm") : restFor(p.x);
  var open=planFor(S.day, S.week).some(function(q){ return !exProgress(q).complete; });
  if(sec>0 && open) startRest(sec, k, restNext(p, si)); else S.rest=null;
  reveal="smooth"; save(); render();
}
function toggleSet(p, si){
  var k=lkey(S.week, S.day, p.x.id, si);
  var rec=S.log[k];
  if(si==="w" && rec && rec.skipped){ restoreWarmup(p); return; }
  if(rec && rec.done){
    rec.done=false; S.log[k]=rec;
    if(S.rest && S.rest.key===k) S.rest=null;
    save(); render(); return;
  }
  var g=ghostFor(p, si);
  var w=rec && rec.w!=null ? rec.w : (g ? g.w : null);
  var r=rec && rec.r!=null ? rec.r : (g ? g.r : null);
  if(r==null){ openPad(p, si, w==null ? "w" : "r"); return; }
  markDone(p, si, w, r);
}

// No "are you sure": the workout is saved at once and the summary offers a way back.
function askFinish(then){
  var st=sessionStats(); if(!st) return;
  if(!st.sets){ S.session=null; S.rest=null; dropAwake(); save(); render(); if(then) then(); return; }
  finishSession();
}
function finishSession(){
  var s=S.session; if(!s) return;
  var st=sessionStats();
  var plan=planFor(s.day, s.week), records=[], heaviest=null;
  plan.forEach(function(p){
    var best=0, bestSet=null;
    for(var si=0; si<p.n; si++){
      var r=S.log[lkey(s.week,s.day,p.x.id,si)];
      if(!isMaxSet(r) || !inSession(r)) continue;
      if(setMax(p.x, r)>best){ best=setMax(p.x, r); bestSet={w:r.w, r:r.r}; }
      if(isBarbell(p.x) && r.w>=BAR_KG && (!heaviest || r.w>heaviest.w)) heaviest={w:r.w, r:r.r, name:p.x.name};
    }
    if(!best) return;
    var before=0;
    allDone(p.x.id).forEach(function(r2){
      if(isMaxSet(r2) && (r2.at||0)<s.start) before=Math.max(before, setMax(p.x, r2));
    });
    if(before>0 && Math.round(best)>Math.round(before)) records.push({id:p.x.id, name:p.x.name, from:Math.round(before), to:Math.round(best), w:bestSet.w, r:bestSet.r});
  });
  S.sessions.push({at:Date.now(), start:s.start, cycle:S.cycle, week:s.week, day:s.day, name:S.program.days[s.day].name,
    tonnage:Math.round(st.tonnage), sets:st.sets, ex:st.ex, min:Math.max(1,Math.round(st.ms/60000)), records:records, heaviest:heaviest});
  S.undo={session:s, week:s.week, day:s.day, focus:S.focus};
  S.session=null; S.rest=null; dropAwake();
  advance(s.week, s.day);
  S.summary=S.sessions.length-1; S.step="summary";
  buzz([16,70,16]); save(); render();
}
function undoFinish(){
  var u=S.undo; if(!u) return;
  S.sessions.pop();
  S.session=u.session; S.week=u.week; S.day=u.day; S.focus=u.focus;
  S.undo=null; S.summary=null; S.step="app"; selectTab("train");
  keepAwake(); save(); render(); tick();
}

function doneDays(w){
  var set={};
  S.sessions.forEach(function(x){ if(x.week===w && (x.cycle||1)===S.cycle) set[x.day]=true; });
  return set;
}
function playableDay(d){ return !!(d && d.exercises.length); }
function advance(w, di){
  var n=S.program.days.length, done=doneDays(w);
  S.focus=null;
  for(var i=1;i<=n;i++){
    var d=(di+i)%n;
    if(playableDay(S.program.days[d]) && !done[d]){ S.week=w; S.day=d; return; }
  }
  // The week is done: open the first day of a later week that is not done yet.
  for(var ww=w+1; ww<=8; ww++){
    var dd=doneDays(ww);
    for(var j=0;j<n;j++) if(playableDay(S.program.days[j]) && !dd[j]){ S.week=ww; S.day=j; return; }
  }
}
function cycleDone(){
  if(S.week<8 || !S.program.days.some(playableDay))return false;
  var d=doneDays(8);
  return S.program.days.every(function(day,i){ return !playableDay(day) || d[i]; });
}

/* ---------- navigation ---------- */

function route(){ var r=(location.hash||"").replace(/^#/,""); return r; }
function go(r){ location.hash=r; }
function back(){ if(history.length>1 && route()) history.back(); else go(""); }
window.addEventListener("hashchange", function(){ if(pad && pad.dirty){ padSave(); save(); } closeSheet(true); render(); });

/* ---------- sheet ---------- */

var sheetFn=null;
// Focus survives re-renders: controls are matched by data-fk, else by name and class.
function focusKey(el){
  if(!el || el===document.body || !el.getAttribute) return null;
  // State classes (is-on and the like) change when a control is used, so they are not part of the key.
  return el.getAttribute("data-fk") || ((el.getAttribute("aria-label")||el.textContent||"").trim()+"|"+el.tagName+"|"+String(el.className).replace(/\s*\bis-[\w-]+/g,""));
}
function refocus(scope, key){
  if(!key || !scope) return false;
  var all=scope.querySelectorAll("button,input,textarea,[tabindex]");
  for(var i=0;i<all.length;i++) if(focusKey(all[i])===key){ try{ all[i].focus({preventScroll:true}); }catch(e){ all[i].focus(); } return true; }
  return false;
}
var opener=null, pendingFocus=null, sheetLabel="";
function setInert(on){ ["app","dock","topbar"].forEach(function(id){ var e=$(id); if(e) e.inert=on; }); }
function openSheet(fn, label){
  if(!sheetFn) opener=focusKey(document.activeElement);
  sheetFn=fn; sheetLabel=label||""; renderSheet();
}
function closeSheet(silent){
  // Closing keeps what was typed; a keypad opened and closed untouched writes nothing.
  if(pad && !silent && pad.dirty){ padSave(); save(); }
  sheetFn=null; pad=null; finder=null;
  var root=$("sheet");
  if(root){ root.className=""; root.innerHTML=""; }
  setInert(false);
  pendingFocus=opener; opener=null;
  if(!silent) render();
}
// The panel is built once per opening; later updates only swap its body, so it does not re-enter.
function renderSheet(){
  var root=$("sheet"); if(!root || !sheetFn) return;
  var body=root.querySelector(".sheet-body");
  if(body){
    var fk=body.contains(document.activeElement) ? focusKey(document.activeElement) : null;
    body.innerHTML=""; put(body, sheetFn());
    if(sheetLabel) root.querySelector(".sheet").setAttribute("aria-label", sheetLabel);
    refocus(body, fk);
    return;
  }
  root.innerHTML="";
  var scrim=h("div",{class:"scrim", onclick:function(){ closeSheet(); }});
  var panel=h("div",{class:"sheet", role:"dialog", "aria-modal":"true", "aria-label":sheetLabel||null, tabindex:"-1"},
    h("div",{class:"grabber","aria-hidden":"true"}),
    btn("sr-only sheet-close", "Закрыть", function(){ closeSheet(); }),
    h("div",{class:"sheet-body"}, sheetFn()));
  root.appendChild(scrim); root.appendChild(panel);
  root.className="is-open";
  setInert(true);
  try{ panel.focus({preventScroll:true}); }catch(e){ panel.focus(); }
  dragToDismiss(panel);
}
// Pull the sheet down by its top edge to close it, like a system sheet.
function dragToDismiss(panel){
  var y0=null, dy=0;
  panel.addEventListener("touchstart", function(e){
    var t=e.touches[0], top=panel.getBoundingClientRect().top;
    if(t.clientY-top>56 || panel.scrollTop>0) return;
    y0=t.clientY; dy=0; panel.style.transition="none";
  }, {passive:true});
  panel.addEventListener("touchmove", function(e){
    if(y0==null) return;
    dy=Math.max(0, e.touches[0].clientY-y0);
    panel.style.transform="translateY("+dy+"px)";
  }, {passive:true});
  panel.addEventListener("touchend", function(){
    if(y0==null) return;
    y0=null; panel.style.transition="";
    if(dy>90) closeSheet(); else panel.style.transform="";
  });
}
function confirmSheet(o){
  openSheet(function(){
    return h("div",{class:"confirm"},
      h("h2",{class:"sheet-title"}, o.title),
      o.text ? h("p",{class:"sheet-text"}, o.text) : null,
      btn("btn btn-primary"+(o.danger?" is-danger":""), o.ok, function(){ sheetFn=null; closeSheet(true); o.onOk(); }),
      btn("btn btn-quiet", o.cancel||"Отмена", function(){ closeSheet(); }));
  }, o.title);
}

/* ---------- keypad ---------- */

var pad=null;
function openPad(p, si, field){
  var rec=cur(p, si)||{}, g=ghostFor(p, si);
  // With nothing known, a barbell starts at the empty bar: the 20 the set row shows.
  var gw=g && g.w!=null ? g.w : (isBarbell(p.x) ? BAR_KG : null);
  pad={p:p, si:si, field:field||"w", done:!!rec.done,
    w:fmt(rec.w!=null ? rec.w : gw),
    r:rec.r!=null ? String(rec.r) : (g && g.r!=null ? String(g.r) : ""),
    ghost:{w:rec.w==null && gw!=null, r:rec.r==null && !!g},
    t:si==="w" ? "w" : (rec.t||null), fresh:{w:rec.w==null, r:rec.r==null}, dirtyFields:{}};
  openSheet(padView, p.x.name+", "+(si==="w" ? "разминка" : "подход "+(si+1)));
}
function padChanged(state,f,v){
  state[f]=v; state.fresh[f]=false; if(state.ghost)state.ghost[f]=false;
  state.dirty=true; if(state.dirtyFields)state.dirtyFields[f]=true;
  state.err=null; buzz(6); renderSheet();
}
function typeIn(state, ch){
  var f=state.field, v=state[f], next=v;
  if(ch==="clear") next="";
  else if(ch==="del") next=v.slice(0,-1);
  else {
    if(state.fresh[f]) v="";
    if(ch===","){ if(f!=="w" || v.indexOf(",")>=0)return; next=(v||"0")+","; }
    else {
      if(v==="0")v="";
      next=v+ch;
      if(f==="w" && next.indexOf(",")>=0 && next.split(",")[1].length>2){
        state.err="До двух знаков после запятой."; buzz([8,40,8]); renderSheet(); return;
      }
    }
    // Reject the extra digit rather than changing the number silently.
    if(num(next)>setValueLimit(f)){
      state.err=setValueError(f); buzz([8,40,8]); renderSheet(); return;
    }
  }
  padChanged(state,f,next);
}
function stepIn(state, d){
  var f=state.field, v=num(state[f])||0;
  v=clampedSetValue(f,v+d);
  padChanged(state,f,f==="w"?fmt(v):String(v));
}
function padSave(all){
  var k=lkey(S.week, S.day, pad.p.x.id, pad.si), rec=S.log[k]||{};
  ["w","r"].forEach(function(f){
    if(!all && !pad.dirtyFields[f])return;
    var v=num(pad[f]);
    if(validSetValue(f,v))rec[f]=v;
    else if(!rec.done)rec[f]=null; // unfinished zero/empty reps do not become a completed set
  });
  rec.t=pad.t;
  S.log[k]=rec;
  return rec;
}
function padNext(){
  var f=pad.field, v=num(pad[f]);
  if((!pad.done || pad.dirtyFields[f]) && !validSetValue(f,v)){
    pad.err=setValueError(f); buzz([8,40,8]); renderSheet(); return;
  }
  if(f==="w"){ pad.field="r"; pad.err=null; renderSheet(); return; }
  // Recording a new set validates both values even when the user skipped from weight
  // to reps. Editing an old completed set does not rewrite untouched historical data.
  if((!pad.done || pad.dirtyFields.w) && !validSetValue("w",num(pad.w))){
    pad.field="w"; pad.err=setValueError("w"); renderSheet(); return;
  }
  var p=pad.p, si=pad.si, rec=padSave(!pad.done);
  sheetFn=null; closeSheet(true);
  if(!rec.done) markDone(p, si, rec.w, rec.r); else { save(); render(); }
}
var TYPE_ORDER=[null,"d","f"], TYPE_RU={d:"Дроп-сет", f:"До отказа"}, TYPE_MARK={d:"дроп", f:"отказ"};
function typeLabel(t){ return TYPE_RU[t] || "Обычный"; }

function slot(state, f, unit){
  var on=state.field===f, v=state[f], ghost=(state.ghost && state.ghost[f]) || !v;
  var shown=v || "0";
  var x=state.p ? state.p.x : state.x;
  var wl=f==="w" && weightNote(x) ? weightNote(x) : "Вес";
  return h("button",{class:"pocket"+(on?" is-focus":""), type:"button", "aria-pressed":String(on), "data-fk":"slot-"+f,
      "aria-label":(f==="w"?wl:"Повторы")+" "+shown+(ghost?", предложено":""),
      onclick:function(){ state.field=f; state.err=null; renderSheet(); }},
    h("span",{class:"disp"+(ghost?" is-ghost":"")+(shown.replace(",","").length>=4?" is-long":"")}, shown),
    on ? h("span",{class:"caret","aria-hidden":"true"}) : null,
    unit ? h("span",{class:"unit"}, unit) : null);
}
function keysGrid(state, retLabel, onRet){
  var isW=state.field==="w", step=isW ? weightStep(state.p ? state.p.x : state.x) : 1;
  function k(ch, label, cls, aria){
    return h("button",{class:"key"+(cls?" "+cls:""), type:"button", "aria-label":aria||null, "data-fk":"key-"+ch, onclick:function(){ typeIn(state, ch); }}, label||ch);
  }
  return h("div",{class:"pad-keyboard"},
    h("div",{class:"pad-keyboard-meta"}, h("small",null,isW?"До "+MAX_SET_WEIGHT+" кг":"До "+MAX_SET_REPS+" повторов"),
      btn("pad-clear","Очистить",function(){typeIn(state,"clear");},{"aria-label":"Очистить поле","data-fk":"key-clear"})),
    h("div",{class:"keys"},
    k("1"), k("2"), k("3"),
    h("button",{class:"key fn", type:"button", "aria-label":"Минус "+fmt(step), onclick:function(){ stepIn(state, -step); }}, "−"+fmt(step)),
    k("4"), k("5"), k("6"),
    h("button",{class:"key fn", type:"button", "aria-label":"Плюс "+fmt(step), onclick:function(){ stepIn(state, step); }}, "+"+fmt(step)),
    k("7"), k("8"), k("9"),
    h("button",{class:"key ret", type:"button", "data-fk":"key-ret", onclick:onRet}, retLabel),
    isW ? k(",", ",", null, "Запятая") : h("span",{class:"key is-blank","aria-hidden":"true"}),
    k("0"),
    k("del", icon("del"), null, "Стереть")));
}
function padView(){
  var p=pad.p, last=pad.si==="w" ? null : lastResult(p.x.id, pad.si);
  var title=pad.si==="w" ? "Разминка" : "Подход "+(pad.si+1);
  var w=num(pad.w);
  return h("div",{class:"pad", "aria-label":p.x.name+", "+title.toLowerCase()},
    h("div",{class:"sh-head"},
      pad.si!=="w" ? h("button",{class:"sh-titles type-btn"+(pad.typeOpen?" is-open":""), type:"button", "aria-expanded":String(!!pad.typeOpen),
          "aria-label":title+", тип: "+typeLabel(pad.t).toLowerCase()+". Изменить тип", onclick:function(){ pad.typeOpen=!pad.typeOpen; renderSheet(); }},
          h("span",{class:"sh-title"}, title), pad.t ? h("span",{class:"sh-type"}, "· "+typeLabel(pad.t).toLowerCase()) : null, icon("down","i-sm"))
        : h("div",{class:"sh-titles"}, h("span",{class:"sh-title"}, title)),
      last ? h("button",{class:"prev", type:"button", "aria-label":"Взять прошлый результат: "+setXR(last.w,last.r),
        onclick:function(){
          var g=validSuggestion(last);
          pad.w=fmt(g.w); pad.r=g.r==null?"":String(g.r); pad.ghost={w:false,r:false}; pad.fresh={w:false,r:false};
          pad.dirtyFields={w:true,r:true}; pad.dirty=true;
          pad.err=(g.w==null && last.w!=null || g.r==null)?"Прошлый результат за пределами допустимых значений. Укажи новые числа.":null;
          buzz(8); renderSheet();
        }},
        icon("again","i-sm"), setXR(last.w, last.r)) : null),
    pad.typeOpen ? h("div",{class:"seg seg-types", role:"radiogroup", "aria-label":"Тип подхода"}, TYPE_ORDER.map(function(t){
      var on=pad.t===t;
      return h("button",{class:"seg-item"+(on?" is-on":""), type:"button", role:"radio", "aria-checked":String(on),
        onclick:function(){ pad.t=t; pad.typeOpen=false; pad.dirty=true; buzz(6); renderSheet(); }}, typeLabel(t));
    })) : null,
    h("div",{class:"sh-value"}, slot(pad,"w","кг"), h("span",{class:"times","aria-hidden":"true"},"×"), slot(pad,"r",null)),
    weightNote(p.x) ? h("p",{class:"sh-hint","aria-hidden":"true"}, weightNote(p.x,"long")) : null,
    pad.err ? h("p",{class:"field-error sheet-err", role:"alert"}, pad.err) : null,
    loadArt(p.x, w, {h:60}) ? h("div",{class:"sh-bar", html:loadArt(p.x, w, {h:60})}) : null,
    keysGrid(pad, pad.field==="w" ? "Повторы" : pad.done ? "Сохранить" : "Записать", padNext));
}

/* ---------- start weight finder ---------- */

var finder=null;
function midReps(range){ var m=String(range||"").match(/(\d+)\D+(\d+)/); return m ? Math.round((+m[1] + +m[2])/2) : 10; }
function finderCalc(){
  var w=num(finder.w), r=num(finder.r), rir=finder.rir;
  if(!(w>0 && validSetValue("w",w) && validSetValue("r",r) && rir!=null)) return null;
  var e=w*(1+(r+rir)/30), target=midReps(finder.x.reps);
  var step=weightStep(finder.x);
  return {w:Math.min(MAX_SET_WEIGHT,Math.max(isBarbell(finder.x) ? BAR_KG : step, Math.round(e/(1+(target+2)/30)/step)*step)), r:Math.min(MAX_SET_REPS,target)};
}
function openFinder(x){ finder={x:x, w:"", r:"", rir:null, field:"w", fresh:{w:true, r:true}}; openSheet(finderView, "Стартовый вес: "+x.name); }
function finderView(){
  var x=finder.x, res=finderCalc();
  return h("div",{class:"pad finder"},
    h("div",{class:"sh-head"}, h("div",{class:"sh-titles"}, h("span",{class:"sh-title"}, "Стартовый вес"))),
    h("p",{class:"sheet-text"}, "Сделай лёгкий подход и запиши, что вышло."+(loadKind(x)==="kb" ? " Если предложенной гири нет, выбери ближайшую более лёгкую." : "")),
    h("div",{class:"sh-value"}, slot(finder,"w","кг"), h("span",{class:"times","aria-hidden":"true"},"×"), slot(finder,"r",null)),
    keysGrid(finder, finder.field==="w" ? "Повторы" : "Готово", function(){
      if(finder.field==="w"){ finder.field="r"; renderSheet(); return; }
      if(finder.rir==null){ finder.err="Выбери, сколько ещё смог бы"; buzz([8,40,8]); renderSheet(); }
    }),
    h("div",{class:"field"},
      h("div",{class:"field-label"}, "Сколько ещё смог бы"),
      h("div",{class:"seg", role:"radiogroup", "aria-label":"Сколько ещё смог бы"}, [0,1,2,3,4,5].map(function(v){
        var on=finder.rir===v;
        return h("button",{class:"seg-item"+(on?" is-on":""), type:"button", role:"radio", "aria-checked":String(on),
          onclick:function(){ finder.rir=v; finder.err=null; buzz(8); renderSheet(); }}, v===5 ? "5+" : String(v));
      })),
      finder.err ? h("p",{class:"field-error", role:"alert"}, finder.err) : null),
    res ? btn("btn btn-primary", "Поставить "+kg(res.w)+NB+"×"+NB+res.r, function(){
      var p=planFor(S.day, S.week).filter(function(q){ return q.x.id===x.id; })[0];
      if(p) for(var si=0; si<p.n; si++){
        var k=lkey(S.week,S.day,x.id,si), rec=S.log[k]||{};
        if(!rec.done){ rec.w=res.w; rec.r=res.r; S.log[k]=rec; }
      }
      S.focus=x.id; save(); closeSheet();
    }) : null);
}

/* ---------- dock: session pill, rest platform, tabs ---------- */

function renderDock(){
  var root=$("dock"); if(!root) return;
  root.innerHTML="";
  if(S.step!=="app"){ root.className=""; setDockSpace(); return; }
  root.className="is-on"+(S.rest?" is-resting":"");
  if(S.rest) root.appendChild(platform());
  else if(S.session) root.appendChild(sessionPill());
  var tabs=[["train","Тренировка","bar"],["food","Питание","bowl"],["progress","Прогресс","steps"]];
  root.appendChild(h("nav",{class:"tabbar", "aria-label":"Разделы"}, tabs.map(function(t){
    var on=S.tab===t[0];
    return h("button",{class:"tab"+(on?" is-on":""), type:"button", "aria-current":on?"page":null,
      onclick:function(){ selectTab(t[0]); if(route()) go(""); else render(); }}, icon(on ? t[2]+"On" : t[2]), h("span",null,t[1]));
  })));
  if(S.session || S.rest) tick();
  restEnter=false;
  setDockSpace();
}
function sessionPill(){
  var s=S.session, st=sessionStats(), plan=planFor(s.day, s.week);
  var here=s.day===S.day && s.week===S.week, focus=here ? focusOf(plan) : null, nowSet=false;
  var marks=[], x=0;
  plan.forEach(function(p, gi){
    if(gi) x+=6;
    for(var si=0; si<p.n; si++){
      var r=S.log[lkey(s.week,s.day,p.x.id,si)];
      if(r && r.done) marks.push('<rect class="rk-d" x="'+x+'" y="0" width="3" height="16" rx="1.5"/>');
      else if(!nowSet && p.x.id===focus){ marks.push('<rect class="rk-now" x="'+x+'" y="0" width="3" height="16" rx="1.5"/>'); nowSet=true; }
      else marks.push('<rect class="rk-todo" x="'+x+'" y="6.5" width="3" height="3" rx="1.5"/>');
      x+=6;
    }
  });
  var rack=h("span",{class:"rack","aria-hidden":"true", html:'<svg viewBox="0 0 '+Math.max(1,x-3)+' 16" preserveAspectRatio="xMinYMid meet">'+marks.join("")+'</svg>'});
  return h("div",{class:"session", role:"group", "aria-label":"Тренировка идёт, сделано "+st.sets+" из "+st.total},
    h("span",{class:"clock", id:"dock-clock"}, clock(st.ms)),
    rack,
    btn("finish", "Завершить", function(){ askFinish(); }));
}
function platform(){
  var left=restLeft(), nx=S.rest.next;
  var load=nx && nx.bar && nx.w>=BAR_KG ? nx.w : BAR_KG;
  return h("div",{class:"platform"+(restEnter && !reduceMotion() ? " enter" : ""), role:"timer",
      "aria-label":"Отдых"+(nx ? ". Дальше: "+nx.title+(nx.r!=null ? ", "+setXR(nx.w,nx.r) : "") : "")},
    h("div",{class:"pl-top"},
      h("span",{class:"pl-time", id:"dock-rest"}, mmss(left)),
      btn("plus", "+30"+NB+"с", function(){ S.rest.end+=30000; S.rest.total+=30; save(); tick(); }, {"aria-label":"Добавить 30 секунд", "data-fk":"rest-plus"})),
    h("div",{class:"pl-bar", html:barSVG(load, {w:322, h:66, rest:left/S.rest.total, label:"Остаток отдыха"})}),
    h("div",{class:"pl-bottom"},
      h("span",{class:"nx"}, nx ? [nx.title, nx.r!=null ? [" · ", h("b",null, setXR(nx.w, nx.r, nx.x))] : null] : "Последний подход позади"),
      btn("skip", "Пропустить", stopRest, {"data-fk":"rest-skip"})),
    S.restPushEnabled?h("p",{class:"rest-push-status","aria-live":"polite"},pushStatusText()):null);
}
function setDockSpace(){
  var d=$("dock"), app=$("app");
  if(d){
    // Secondary pages keep the timer available without sacrificing the whole screen.
    d.classList.toggle("is-compact", !!(S.rest && (document.body.clientHeight<650 || !app.classList.contains("view-train"))));
  }
  var hgt=d && d.classList.contains("is-on") ? d.getBoundingClientRect().height : 0;
  document.documentElement.style.setProperty("--dock", Math.round(hgt)+"px");
}
// Keep the app in the actual visible viewport while the software keyboard is open.
// On blur discard keyboard dimensions, including stale Safari visualViewport values.
function syncViewport(){
  var vv=window.visualViewport, el=document.activeElement, root=document.documentElement;
  var textFocus=!!(el && (el.tagName==="TEXTAREA" || (el.tagName==="INPUT" && !/^(?:button|checkbox|radio|file|submit|range|color|reset|image|hidden)$/i.test(el.type)) || el.isContentEditable));
  var keyboard=!!(textFocus && vv && Math.abs(vv.scale-1)<.05 && (window.innerHeight-vv.height>100 || vv.height<480));
  document.body.classList.toggle("is-keyboard",keyboard);
  if(keyboard){
    root.style.setProperty("--viewport-height",Math.round(vv.height)+"px");
    root.style.setProperty("--viewport-top",Math.round(vv.pageTop||0)+"px");
  } else {
    root.style.removeProperty("--viewport-height");
    root.style.removeProperty("--viewport-top");
  }
  setDockSpace();
}
function onViewportChange(){ requestAnimationFrame(syncViewport); }

/* ---------- screens: training ---------- */

function gearBtn(){ return btn("icon-btn", icon("gear"), function(){ go("settings"); }, {"aria-label":"Настройки"}); }
function pageHead(title, sub, opts){
  opts=opts||{};
  return h("header",{class:"head"+(opts.back?" head-page":"")},
    opts.back ? h("div",{class:"head-nav"}, btn("icon-btn back-btn", icon("back"), opts.onBack||back, {"aria-label":"Назад"})) : null,
    h("div",{class:"head-row"}, h("h1",{class:"head-title"}, title), opts.action||null),
    sub ? h("p",{class:"head-sub"}, sub) : null);
}

function renderTrain(root){
  // Preserve day indices referenced by logs and substitutions in older plans.
  if(!S.session && !playableDay(S.program.days[S.day]))advance(S.week,-1);
  if(cycleDone()){
    root.appendChild(pageHead("Цикл пройден", "8 недель позади", {action:headAct()}));
    root.appendChild(h("section",{class:"empty"},
      h("p",null,"Собери новую программу. Веса и история останутся."),
      btn("btn btn-primary", "Собрать новую программу", rerunWizard)));
    return;
  }
  var day=S.program.days[S.day], ph=phase(S.week), plan=planFor(S.day, S.week);
  root.appendChild(h("header",{class:"head"},
    h("div",{class:"head-row"},
      h("h1",{class:"head-title"}, h("button",{class:"title-btn", type:"button", "data-fk":"day-title", onclick:openDayPicker, "aria-label":day.name+". Выбрать тренировку"},
        day.name, icon("down","i-sm"))),
      headAct()),
    h("button",{class:"week", type:"button", onclick:function(){ go("program"); }},
      "Неделя"+NB+S.week+" из"+NB+"8 · "+ph.name, icon("next","i-sm"))));
  if(!plan.length){
    root.appendChild(h("section",{class:"empty"},
      h("p",null,"С твоим инвентарём и ограничениями для этого дня не нашлось безопасных упражнений."),
      btn("btn btn-quiet", "Изменить инвентарь", function(){ editStep("gym"); })));
    return;
  }
  var focus=focusOf(plan), list=h("div",{class:"list paper-list"});
  var done=0, total=0;
  plan.forEach(function(p){ var pr=exProgress(p); done+=pr.done; total+=pr.total; });
  root.appendChild(h("div",{class:"paper-progress"},
    h("div",{class:"paper-progress-line"},h("span",null,"Подходы сегодня"),h("b",null,done+" / "+total)),
    h("div",{class:"paper-track",role:"progressbar","aria-label":"Рабочие подходы","aria-valuemin":"0","aria-valuemax":String(total),"aria-valuenow":String(done)},
      h("i",{style:"width:"+(total?done/total*100:0)+"%"}))));
  var select=h("select",{id:"exercise-picker","data-fk":"exercise-picker","aria-label":"Выбрать упражнение",onchange:function(){S.focus=select.value;reveal="auto";save();render();}},
    plan.map(function(p){var pr=exProgress(p);return h("option",{value:p.x.id,selected:p.x.id===focus?true:null},p.x.name+" · "+pr.done+"/"+pr.total);}));
  root.appendChild(h("div",{class:"paper-picker"},h("label",{for:"exercise-picker"},"Упражнение"),select));
  var open=plan.filter(function(p){return p.x.id===focus;})[0];
  if(open)root.appendChild(exOpen(open));
  root.appendChild(h("div",{class:"paper-list-head"},h("h2",{class:"section-title"},"Все упражнения"),h("span",null,plan.length+NB+plural(plan.length,"упражнение","упражнения","упражнений"))));
  plan.forEach(function(p){ list.appendChild(exRow(p,p.x.id===focus)); });
  root.appendChild(list);
}

// Done sets as marks whose height is the reps: the fatigue curve without a word.
function repMarks(p){
  var out=[];
  for(var si=0; si<p.n; si++){
    var r=cur(p, si);
    if(r && r.done) out.push(h("b",{style:"height:"+Math.max(6, Math.min(24, 2+(r.r||0)*2)).toFixed(1)+"px"}));
    else out.push(h("i"));
  }
  return h("span",{class:"marks","aria-hidden":"true"}, out);
}
function exRow(p, selected){
  var pr=exProgress(p);
  return h("button",{class:"ex"+(selected?" paper-selected":"")+(pr.complete?" done":pr.done?" started":""), type:"button", "data-fk":"ex-list-"+p.x.id,"aria-pressed":String(!!selected),
      "aria-label":p.x.name+(pr.complete ? ", выполнено" : pr.done ? ", сделано "+pr.done+" из "+pr.total : ""),
      onclick:function(){ S.focus=p.x.id; reveal="auto"; save(); render(); }},
    h("span",{class:"paper-ex-status","aria-hidden":"true"},pr.complete?"✓":selected?"•":""),h("span",{class:"nm"}, p.x.name),h("b",{class:"paper-ex-count"},pr.done+"/"+pr.total));
}

function setLabel(si){ return si==="w" ? "Разминка" : String(si+1); }
function exactGuide(x){
  return Object.hasOwn(GUIDE_NAMES,x.id) && GUIDE_NAMES[x.id]===x.name;
}
var NO_VARIANT_GUIDE="Для этого варианта пока нет видео.";
function exOpen(p){
  var x=p.x;
  var sec=h("section",{class:"cur", "aria-label":"Текущее упражнение: "+x.name});
  sec.appendChild(h("div",{class:"cur-row"},
    h("button",{class:"cur-title", type:"button", "data-fk":"ex-"+x.id, onclick:function(){ go("ex/"+x.id); }}, x.name, NB, icon("next","i-sm")),
    h("span",{class:"cur-tg"}, x.reps)));
  if(exactGuide(x)){
    var guideWrap=h("div",{class:"cur-guide"});
    function guideEntry(){
      var guide=guideButton(x.id,null,false,"Техника в 3D");
      var hide=btn("link guide-hide","Скрыть технику",function(){disposeGuides();guideEntry();});
      hide.hidden=true;
      guide.addEventListener("click",function(e){ if(e.target.closest(".guide-open"))hide.hidden=false; },true);
      guideWrap.replaceChildren(guide,hide);
    }
    guideEntry(); sec.appendChild(guideWrap);
  }else sec.appendChild(h("p",{class:"cue"},[x.cue,NO_VARIANT_GUIDE].filter(Boolean).join(" ")));
  var slot=dayExercises(S.day,S.week).findIndex(e=>e.id===x.id);
  if(slot>=0) sec.appendChild(btn("swap-entry",[icon("again","i-sm"),"Заменить упражнение",icon("next","i-sm")],
    function(){openConstructor(S.day,slot);},{"data-fk":"swap-current"}));
  var active=firstOpen(p);
  var sets=h("div",{class:"sets", role:"list"}), order=(p.warm ? ["w"] : []);
  for(var j=0;j<p.n;j++) order.push(j);
  if(active!==null)sets.appendChild(S.rest ? nextRow(p,active) : activeSet(p,active));
  else sets.appendChild(h("p",{class:"paper-complete"},icon("tick","i-sm"),"Все рабочие подходы выполнены"));
  var history=order.filter(function(si){return si!==active;});
  if(history.length)sets.appendChild(h("div",{class:"paper-set-head"},"Подходы"));
  history.forEach(function(si){
    var rec=cur(p, si);
    sets.appendChild(rec&&rec.done?doneRow(p,si,rec):si==="w"&&rec&&rec.skipped?skippedWarmRow(p):todoRow(p,si));
  });
  sec.appendChild(sets);
  return sec;
}
function skippedWarmRow(p){
  return h("div",{class:"set skipped",role:"listitem"},
    h("span",{class:"lab"},"Разминка"),
    h("span",{class:"val"},"Пропущена"),
    btn("puck todo",icon("again","i-mark"),function(){restoreWarmup(p);},{"aria-label":"Восстановить разминку","data-fk":"warm-restore"}));
}
function doneRow(p, si, rec){
  var tag=si!=="w" && rec.t ? TYPE_MARK[rec.t] : null;
  return h("div",{class:"set", role:"listitem"},
    h("span",{class:"lab"}, setLabel(si), tag ? h("span",{class:"lab-tag"}, " · "+tag) : null),
    h("button",{class:"val", type:"button", "data-fk":"val-"+p.x.id+"-"+si, onclick:function(){ openPad(p, si, "w"); }, "aria-label":setLabel(si)+(tag?", "+TYPE_RU[rec.t].toLowerCase():"")+": "+setXR(rec.w,rec.r,p.x)+". Изменить"},
      setXR(rec.w,rec.r,p.x)),
    h("button",{class:"puck", type:"button", "data-fk":"puck-"+p.x.id+"-"+si, onclick:function(){ toggleSet(p, si); },
      "aria-label":(si==="w"?"Разминка выполнена":"Подход "+(si+1)+" выполнен")+", снять отметку"}, icon("tick","i-mark")));
}
function todoRow(p, si){
  var g=planned(p, si);
  return h("div",{class:"set todo", role:"listitem"},
    h("span",{class:"lab"}, setLabel(si)),
    h("button",{class:"val", type:"button", "data-fk":"val-"+p.x.id+"-"+si, onclick:function(){ openPad(p, si, "w"); }, "aria-label":setLabel(si)+(g && g.r!=null ? ": "+setXR(g.w,g.r,p.x)+", предложено" : "")+". Изменить"},
      g && g.r!=null ? setXR(g.w,g.r,p.x) : "—"),
    h("button",{class:"puck todo", type:"button", "data-fk":"puck-"+p.x.id+"-"+si, onclick:function(){ toggleSet(p, si); },
      "aria-label":"Отметить "+(si==="w"?"разминку":"подход "+(si+1))}, h("i")));
}
// During rest the next set's numbers live on the platform; the row keeps only its number.
function nextRow(p, si){
  return h("div",{class:"set next", role:"listitem"},
    h("span",{class:"lab"}, setLabel(si)), si==="w"?btn("val warm-skip-inline","Пропустить",function(){skipWarmup(p);},{"aria-label":"Пропустить разминку","data-fk":"warm-skip"}):h("span"),
    h("button",{class:"puck todo", type:"button", "data-fk":"puck-"+p.x.id+"-"+si, onclick:function(){ toggleSet(p, si); },
      "aria-label":"Отметить "+(si==="w"?"разминку":"подход "+(si+1))}, h("i")));
}
function activeSet(p, si){
  var rec=cur(p, si)||{}, g=ghostFor(p, si), last=si==="w" ? null : lastResult(p.x.id, si);
  var w=rec.w!=null ? rec.w : (g ? g.w : null), r=rec.r!=null ? rec.r : (g ? g.r : null);
  var gw=rec.w==null && g!=null && g.w!=null, gr=rec.r==null && g!=null && g.r!=null;
  function pocket(v, field, ghost, unit){
    var shown=v!=null ? (field==="w" ? (loadKind(p.x)==="bw" && v>0 ? "+" : "")+fmt(v) : String(v)) : (field==="w" && isBarbell(p.x) ? "20" : "—");
    return h("button",{class:"pocket", type:"button", "data-fk":"act-"+p.x.id+"-"+field, onclick:function(){ openPad(p, si, field); },
        "aria-label":(field==="w" ? (weightNote(p.x)||"Вес")+" " : "Повторы ")+shown+(ghost?", предложено":"")+". Изменить"},
      h("span",{class:"fig"+(ghost||v==null?" is-ghost":"")+(shown.replace(",","").length>=4?" is-long":"")}, shown),
      unit ? h("span",{class:"unit"}, unit) : null);
  }
  function stepValue(field, delta){
    var k=lkey(S.week,S.day,p.x.id,si), record=S.log[k]||{}, g=planned(p,si), value=field==="w" ? (g&&g.w!=null?g.w:(isBarbell(p.x)?BAR_KG:0)) : (g&&g.r!=null?g.r:(si==="w"?8:midReps(p.x.reps)));
    record[field]=clampedSetValue(field,(Number(value)||0)+delta);
    S.log[k]=record; save(); buzz(6); render();
  }
  function paperValue(v,field,ghost,unit){
    var step=field==="w"?weightStep(p.x):1,name=field==="w"?(weightNote(p.x)||"Вес"):"Повторы";
    return h("div",{class:"paper-counter"},pocket(v,field,ghost,unit),
      h("div",{class:"paper-counter-buttons"},
        btn("paper-step","−",function(){stepValue(field,-step);},{"aria-label":"Уменьшить "+name,"data-fk":"paper-"+field+"-"}),
        btn("paper-step","+",function(){stepValue(field,step);},{"aria-label":"Увеличить "+name,"data-fk":"paper-"+field+"+"})));
  }
  return h("div",{class:"act", role:"listitem"},
    h("div",{class:"act-top"},
      h("span",{class:"lab"}, setLabel(si)),
      last ? h("button",{class:"prev", type:"button", "aria-label":"Взять прошлый результат: "+setXR(last.w,last.r,p.x),
        onclick:function(){ var k=lkey(S.week,S.day,p.x.id,si), rc=S.log[k]||{}; var prev=validSuggestion(last); rc.w=prev.w; rc.r=prev.r; S.log[k]=rc; buzz(8); save(); render(); }},
        icon("again","i-sm"), setXR(last.w,last.r,p.x))
      : (!hasHistory(p.x.id) && !exProgress(p).done ? btn("link", ["Подобрать стартовый вес", icon("next","i-sm")], function(){ openFinder(p.x); }) : null)),
    loadArt(p.x, w, {compact:true}) ? h("div",{class:"act-bar", html:loadArt(p.x, w, {compact:true})}) : null,
    h("div",{class:"entry paper-entry"},
      paperValue(w,"w",gw,"кг"), h("span",{class:"times","aria-hidden":"true"},"×"),paperValue(r,"r",gr,"повт.")),
    weightNote(p.x) ? h("p",{class:"act-hint","aria-hidden":"true"},weightNote(p.x,"short")):null,
    h("button",{class:"go paper-go",type:"button","data-fk":"go-"+p.x.id,onclick:function(){toggleSet(p,si);},
      "aria-label":"Записать "+(si==="w"?"разминку":"подход "+(si+1))+(r!=null ? ": "+setXR(w,r,p.x) : "")},icon("tick","i-go"),si==="w"?"Записать разминку":"Записать подход"),
    si==="w"?btn("warm-skip","Пропустить разминку",function(){skipWarmup(p);},{"data-fk":"warm-skip"}):null);
}

function openDayPicker(){
  if(guardSession("Заверши её, прежде чем выбирать другой день.", openDayPicker)) return;
  openSheet(function(){
    var done=doneDays(S.week);
    return h("div",{class:"picker"},
      h("div",{class:"week-step"},
        btn("icon-btn", icon("back"), function(){ if(S.week>1){ S.week--; S.focus=null; save(); renderSheet(); } }, {"aria-label":"Предыдущая неделя", disabled:S.week<=1?true:null}),
        h("div",{class:"week-step-label"}, h("b",null,"Неделя"+NB+S.week), h("span",null, phase(S.week).name)),
        btn("icon-btn", icon("next"), function(){ if(S.week<8){ S.week++; S.focus=null; save(); renderSheet(); } }, {"aria-label":"Следующая неделя", disabled:S.week>=8?true:null})),
      h("div",{class:"options", role:"radiogroup", "aria-label":"День"}, S.program.days.map(function(d, i){
        if(!playableDay(d))return null;
        return h("button",{class:"option"+(i===S.day?" is-on":""), type:"button", role:"radio", "aria-checked":String(i===S.day),
            onclick:function(){ S.day=i; S.focus=null; save(); closeSheet(); }},
          h("span",{class:"option-label"}, d.name),
          done[i] ? h("span",{class:"option-meta"}, "сделано") : null, i===S.day ? icon("tick","i-sm option-tick") : null);
      })));
  }, "Выбор тренировки");
}

/* ---------- screens: summary ---------- */

function renderSummary(root){
  var s=S.sessions[S.summary];
  if(!s){ S.step="app"; render(); return; }
  var nextName=!cycleDone() && S.program.days[S.day] ? S.program.days[S.day].name : null;
  var rec=s.records[0], recEx=rec ? findExercise(rec.id) : null;
  var art=rec && recEx && rec.w!=null ? loadArt(recEx.x, rec.w, {cls:"is-ink"}) : (!rec && s.heaviest ? barSVG(s.heaviest.w, {w:402, len:470, h:76, cls:"bleed is-ink"}) : "");
  root.appendChild(h("section",{class:"summary"},
    h("p",{class:"sum-kicker"}, "Сохранено"),
    h("h1",{class:"sum-title"}, s.name),
    h("p",{class:"sum-line"}, big(s.tonnage)+NB+"кг · "+s.sets+NB+plural(s.sets,"подход","подхода","подходов")+" · "+s.min+NB+"мин"),
    rec ? h("div",{class:"sum-record"},
      h("span",{class:"hero-name"}, rec.name),
      h("span",{class:"hero-num"}, String(rec.to), h("span",{class:"hero-unit"}, NB+"кг")),
      h("span",{class:"hero-sub"}, "Новый расчётный максимум, было "+rec.from+NB+"кг")) : null,
    art ? h("figure",{class:"sum-bar"}, h("div",{html:art}),
      h("figcaption",null, rec ? "Лучший подход: "+setXR(rec.w, rec.r, recEx && recEx.x) : "Самый тяжёлый подход: "+setXR(s.heaviest.w, s.heaviest.r)+" · "+s.heaviest.name)) : null,
    s.records.length>1 ? h("div",{class:"rows sum-more"}, s.records.slice(1).map(function(r){
      return h("div",{class:"row"}, h("span",{class:"row-label"}, r.name), h("span",{class:"row-value"}, r.from+NB+"→"+NB+r.to+NB+"кг"));
    })) : null,
    nextName ? h("p",{class:"sum-next"}, "Дальше: ", h("b",null, nextName)) : null));
  root.appendChild(h("div",{class:"bottom-action stack"},
    btn("btn btn-primary", "Готово", function(){ S.step="app"; S.summary=null; S.undo=null; selectTab("train"); save(); render(); }),
    S.undo ? btn("link link-center", "Вернуться к тренировке", undoFinish) : null));
}

/* ---------- screens: food ---------- */

function regenNutrition(keepMenu){
  var p=S.profile;
  if(!keepMenu) S.nutI=0;
  S.nutrition=FORGE.generateNutrition({sex:p.sex, age:p.age, height:p.height, weight:p.weight, bodyfat:p.bodyfat||null,
    activity:p.activity, trainingDays:p.days, trainingMinutes:p.minutes, dailySteps:p.dailySteps, goal:p.nutgoal, meals:p.meals, restrictions:p.restrictions, dayIndex:S.nutI});
}
var RESTR_SHORT={lactose:"без лактозы", milk_allergy:"без молочного", gluten:"без глютена", celiac:"без глютена", egg:"без яиц", peanut:"без арахиса",
  treenut:"без орехов", soy:"без сои", fish:"без рыбы", shellfish:"без ракообразных и моллюсков", vegetarian:"вегетарианское", vegan:"веганское",
  pescatarian:"пескетарианское", halal:"без свинины", no_beef:"без говядины", fodmap:"без FODMAP",
  wheat:"без пшеницы", sesame:"без кунжута", crustaceans:"без ракообразных", molluscs:"без моллюсков", mustard:"без горчицы",
  celery:"без сельдерея", sulfites:"без сульфитов", lupin:"без люпина", legumes:"без бобовых", sunflower:"без семечек",
  poultry:"без птицы", no_supplements:"без добавок", no_honey:"без мёда"};
function restrictionsShort(list){
  list=list||[];
  if(list.length>2) return [list.length+NB+plural(list.length,"ограничение","ограничения","ограничений")];
  var out=[]; list.forEach(function(k){
    var t=Object.hasOwn(RESTR_SHORT,k)?RESTR_SHORT[k]:null;
    if(!t&&typeof k==="string"&&k.startsWith("no:")){var f=FORGE.foodCatalog.find(x=>x.id===k.slice(3));if(f)t="без: "+f.ru;}
    if(t&&out.indexOf(t)<0)out.push(t);
  });
  return out;
}
// The meal that fits the clock opens by itself; the rest stay folded.
var mealOpen=null;
var MEAL_HOURS={3:[7,13,19], 4:[7,13,16,19], 5:[7,11,14,17,20], 6:[7,10,13,16,19,22]};
function mealNow(n){
  var hrs=MEAL_HOURS[n]||MEAL_HOURS[4], hr=new Date().getHours(), idx=0;
  hrs.forEach(function(t, i){ if(hr>=t-1) idx=i; });
  return Math.min(idx, n-1);
}
function paperMacro(label, value, pct, cls){
  return h("div",{class:"paper-macro "+cls},h("span",{class:"paper-macro-label"},h("i",{"aria-hidden":"true"}),label),
    h("b",null,big(value),h("small",null," г")),h("span",{class:"paper-macro-pct"},pct+"% энергии"));
}
function ensureNutrition(){
  // Migrate only the derived estimate, not the profile, sessions or existing workout history.
  if(!S.nutrition || !S.nutrition.energy || !Object.hasOwn(S.nutrition.energy,"components")){
    regenNutrition(true);save();
  }
}
function expenseCard(e,details){
  if(!e.components)return null;
  var c=e.components, total=Math.max(1,e.tdee);
  var a=c.bmr/total*100,b=(c.bmr+c.neat)/total*100,d=(c.bmr+c.neat+c.eat)/total*100;
  var rows=[["Обмен (BMR)","bmr"],["Бытовая активность (NEAT)","neat"],["Тренировки (EAT)","eat"],["Пищеварение (TEF)","tef"]];
  return h("section",{class:"expense-card","aria-label":"Расчётный общий расход калорий"},
    h("div",{class:"expense-head"},h("div",null,h("h2",null,"Общий расход (TDEE)"),h("p",null,"Расчётный средний день")),
      btn("paper-small-link",["Активность",icon("next","i-sm")],function(){editStep("activity");})),
    h("div",{class:"expense-body"},
      h("div",{class:"expense-ring",style:"--expense-a:"+a+"%;--expense-b:"+b+"%;--expense-c:"+d+"%","aria-label":"Всего "+big(e.tdee)+" килокалорий"},
        h("div",null,h("strong",null,big(e.tdee)),h("span",null,"ккал / день"))),
      h("dl",{class:"expense-legend"},rows.map(function(row){return h("div",{class:"expense-line"},h("dt",null,h("span",{class:"expense-dot",style:"--dot:var(--expense-"+row[1]+")","aria-hidden":"true"}),row[0]),h("dd",null,big(c[row[1]])));}))),
    h("div",{class:"expense-inputs"},
      h("span",null,e.neatSource==="steps"?"Шаги вне тренировок: "+big(e.dailySteps)+" · ≈"+big(e.stepsKcal)+" ккал":"Бытовая активность: "+e.activity),
      h("span",null,"Тренировки: "+e.trainingDays+" × "+e.trainingMinutes+" мин в неделю")),
    h("details",{class:"expense-detail",open:details?true:null},h("summary",null,"Как рассчитано"),
      h("p",null,"Обмен — энергия в покое. NEAT — движение вне тренировок. EAT — средний расход на запланированных тренировках. TEF — расход на переваривание пищи."),
      (e.assumptions||[]).map(t=>h("p",null,t)),
      h("p",null,"Это оценка, а не измерение. FORGE не получает шаги или данные часов автоматически.")));
}
function minorNutrition(root,n){
  root.appendChild(h("section",{class:"paper-empty"},h("h2",null,"Питание в период роста"),h("p",null,(n.day&&n.day.error)||"До 18 лет не рассчитываем взрослую норму калорий или дефицит. Для индивидуального рациона обратись к педиатру или диетологу.")));
}
function renderFood(root){
  ensureNutrition();
  var n=S.nutrition, e=n.energy, m=n.macros;
  if(e.isMinor){root.appendChild(pageHead("Питание",null,{action:headAct()}));minorNutrition(root,n);return;}

  root.appendChild(pageHead("Питание", [e.label].concat(restrictionsShort(S.profile.restrictions)).join(" · "), {action:headAct()}));
  var restrictions=S.profile.restrictions||[];
  if(restrictions.includes("shellfish")&&!restrictions.includes("fish")){
    root.appendChild(h("div",{class:"paper-food-note allergy-clarification"},h("p",null,"Пункт «Ракообразные и моллюски» не исключает рыбу. Если нужно исключить и рыбу, отметь её отдельно."),
      btn("paper-small-link",["Проверить ограничения",icon("next","i-sm")],function(){editStep("food");})));
  }
  var macroEnergy=Math.max(1,m.protein*4+m.fat*9+m.carbs*4), proteinPct=Math.round(m.protein*4/macroEnergy*100), fatPct=Math.round(m.fat*9/macroEnergy*100), carbPct=Math.max(0,100-proteinPct-fatPct);
  root.appendChild(h("section",{class:"paper-food-target"},
    h("div",{class:"paper-food-top"},h("span",{class:"paper-eyebrow"},"ПЛАН НА ДЕНЬ"),
      btn("paper-small-link",["Настроить",icon("next","i-sm")],function(){go("food-details");})),
    h("div",{class:"paper-energy-body"},
      h("div",{class:"paper-energy-text"}, h("span",{class:"paper-muted"},"Дневная норма"), h("strong",null,big(e.target)), h("span",{class:"paper-muted"},"ккал в день")),
      h("div",{class:"paper-energy-ring",style:"--protein:"+proteinPct+"%;--fat:"+Math.min(100,proteinPct+fatPct)+"%","aria-label":"Доли энергии: белки "+proteinPct+"%, жиры "+fatPct+"%, углеводы "+carbPct+"%"},h("span",null,icon("bowl"),h("small",null,"КБЖУ")))),
    h("div",{class:"paper-macro-grid"},paperMacro("Белки",m.protein,proteinPct,"protein"),paperMacro("Жиры",m.fat,fatPct,"fat"),paperMacro("Углеводы",m.carbs,carbPct,"carbs"))));
  root.appendChild(expenseCard(e,false));
  var alerts=[];
  if(e.floored) alerts.push("Расчёт ограничен нижней границей; персональные потребности различаются.");
  if(S.profile.nutgoal==="cut"&&e.label!=="Сушка"&&n.goalNotes&&n.goalNotes.length)alerts.push(n.goalNotes[0]);
  (n.restrictionNotes||[]).forEach(function(t){alerts.push(t);});
  (n.fitNotes||[]).forEach(function(t){ alerts.push(t); });
  if(alerts.length) root.appendChild(h("div",{class:"paper-food-note"}, alerts.map(function(t){ return h("p",null,t); })));
  if(n.day && n.day.error){
    root.appendChild(h("section",{class:"paper-empty"}, h("p",null,n.day.error),btn("btn btn-quiet","Проверить список ограничений",function(){editStep("food");})));
    return;
  }
  var list=n.day.meals, open=mealOpen==null || mealOpen>=list.length ? mealNow(list.length) : mealOpen;
  var menuKcal=list.reduce(function(total,meal){return total+meal.total.kcal;},0);
  root.appendChild(h("div",{class:"paper-section-head"},h("div",null,h("h2",null,"Меню на день"),h("p",null,list.length+NB+plural(list.length,"приём","приёма","приёмов")+" пищи · "+big(Math.round(menuKcal))+NB+"ккал")),btn("paper-round-action",icon("refresh"),function(){S.nutI++;regenNutrition(true);save();render();},{"aria-label":"Другое меню"})));
  var meals=h("div",{class:"paper-meals"});
  list.forEach(function(meal,i){
    var isOpen=i===open, t=meal.total, pct=Math.max(0,Math.min(100,Math.round(t.kcal/Math.max(1,menuKcal)*100)));
    var toggle=btn("paper-meal-toggle",[
      h("span",{class:"paper-meal-index"},String(i+1).padStart(2,"0")),
      h("span",{class:"paper-meal-title"},h("b",null,meal.name),h("small",null,"Б "+t.p+" · Ж "+t.f+" · У "+t.c+" г")),
      h("span",{class:"paper-meal-energy"},h("b",null,Math.round(t.kcal)),h("small",null,"ккал")),icon(isOpen?"down":"next","i-sm")],
      function(){mealOpen=isOpen?-1:i;render();},{"aria-expanded":String(isOpen),"data-fk":"meal-"+i});
    meals.appendChild(h("section",{class:"paper-meal"+(isOpen?" is-open":""),"aria-label":meal.name},
      toggle,h("div",{class:"paper-meal-track","aria-hidden":"true"},h("i",{style:"width:"+pct+"%"})),
      isOpen?h("ul",{class:"paper-meal-items"},meal.items.map(function(it){return h("li",null,h("span",null,it.ru),h("b",null,it.grams+NB+"г"));})):null));
  });
  root.appendChild(meals);
  if(askOn()) root.appendChild(btn("paper-feature-action",[h("span",{class:"paper-feature-icon"},icon("photo")),h("span",null,h("b",null,"Оценить блюдо по фото"),h("small",null,"Приблизительные калории и КБЖУ")),icon("next","i-sm")],function(){openAsk({});pickPhoto();}));
}
function renderFoodDetails(root){
  ensureNutrition();
  var n=S.nutrition, e=n.energy, p=S.profile;
  root.appendChild(pageHead("Норма", null, {back:true}));
  if(e.isMinor){minorNutrition(root,n);return;}
  root.appendChild(expenseCard(e,true));
  root.appendChild(h("section",{class:"group"},
    h("div",{class:"field"}, h("div",{class:"field-label"},"Цель"),
      options([["cut","Сушка"],["maintain","Поддержание"],["recomp","Рекомпозиция"],["bulk","Набор массы"]], p.nutgoal,
        function(v){ p.nutgoal=v; p.nutgoalSet=true; regenNutrition(); save(); render(); })),
    segField("Приёмов пищи", [[3,"3"],[4,"4"],[5,"5"],[6,"6"]], p.meals,
      function(v){ p.meals=v; regenNutrition(); save(); render(); })));
  root.appendChild(h("dl",{class:"facts"},
    fact("Расход за день", big(e.tdee)+NB+"ккал"),
    fact("Обмен в покое", big(e.bmr)+NB+"ккал"),
    fact("Темп", e.rate),
    fact("Активность", e.activity),
    fact("Формула", e.formula)));
  var tips=(n.goalNotes||[]).concat(n.restrictionNotes||[]);
  if(tips.length) root.appendChild(h("section",{class:"prose"}, h("h2",{class:"section-title"},"Советы"), tips.map(function(t){ return h("p",null,t); })));
}
function fact(k, v){ return h("div",{class:"fact"}, h("dt",null,k), h("dd",null,v)); }
function segField(label, opts, value, onPick){
  return h("div",{class:"field"},
    h("div",{class:"field-label"}, label),
    h("div",{class:"seg", role:"radiogroup", "aria-label":label}, opts.map(function(o){
      var on=value===o[0];
      return h("button",{class:"seg-item"+(on?" is-on":""), type:"button", role:"radio", "aria-checked":String(on),
        onclick:function(){ onPick(o[0]); }}, o[1]);
    })));
}

/* ---------- screens: progress ---------- */

// Gain is counted from the best set of the first workout, so lighter sets early in that workout
// do not show up as progress.
var FIRST_WORKOUT_MS=6*3600e3;
function bestByExercise(){
  var out={};
  function take(id, r){
    if(!isMaxSet(r)) return;
    var f=findExercise(id), e=f ? setMax(f.x, r) : e1rm(r.w, r.r); if(!e) return;
    var o=out[id]||(out[id]={id:id, best:0, first:null, firstAt:Infinity, at:0, sets:[]});
    if(e>o.best){ o.best=e; o.at=r.at||0; o.w=r.w; o.r=r.r; }
    o.firstAt=Math.min(o.firstAt, r.at||0); o.sets.push({e:e, at:r.at||0});
  }
  for(var k in S.log) take(k.split("|")[2], S.log[k]);
  S.past.forEach(function(r){ take(r.id, r); });
  return Object.keys(out).map(function(k){
    var o=out[k];
    o.first=0; o.sets.forEach(function(x){ if(x.at-o.firstAt<FIRST_WORKOUT_MS) o.first=Math.max(o.first, x.e); });
    delete o.sets; return o;
  });
}
function weeksAgo(ts){ var n=Math.max(1, Math.round((Date.now()-ts)/(7*864e5))); return n===1 ? "неделю" : n+NB+plural(n,"неделю","недели","недель"); }
function paperStat(label,value,unit,ico){
  return h("div",{class:"paper-stat"},h("span",{class:"paper-stat-label"},icon(ico,"i-sm"),label),h("b",null,value),h("small",null,unit));
}
function renderProgress(root){
  root.appendChild(pageHead("Прогресс","Дневник и личные рекорды",{action:headAct()}));
  var sessions=S.sessions, sets=sessions.reduce(function(v,x){return v+(Number(x.sets)||0);},0), tonnage=sessions.reduce(function(v,x){return v+(Number(x.tonnage)||0);},0);
  root.appendChild(h("div",{class:"paper-section-head paper-overview-head"},h("div",null,h("h2",null,"Твоя статистика"),h("p",null,"Все завершённые тренировки"))));
  root.appendChild(h("div",{class:"paper-stat-grid"},
    paperStat("Тренировки",big(sessions.length),"завершено","tick"),paperStat("Подходы",big(sets),"рабочих","bar"),paperStat("Объём",big(Math.round(tonnage)),"кг","steps")));
  var bests=bestByExercise().filter(function(o){return findExercise(o.id);}).sort(function(a,b){return b.at-a.at;});
  var top=bests.filter(function(o){return Math.round(o.best)>Math.round(o.first||o.best);})[0]||bests[0];
  if(top){
    var ex=findExercise(top.id).x, gain=Math.round(top.best)-Math.round(top.first||top.best), graph=chartSVG(seriesFor(top.id));
    root.appendChild(h("div",{class:"paper-section-head"},h("h2",null,"Личные рекорды")));
    root.appendChild(h("button",{class:"hero paper-record",type:"button",onclick:function(){go("ex/"+top.id);}},
      h("span",{class:"paper-record-top"},h("span",{class:"paper-eyebrow"},"ЛУЧШИЙ РЕЗУЛЬТАТ"),icon("next","i-sm")),
      h("span",{class:"hero-name"},ex.name),
      h("span",{class:"paper-record-value"},h("span",null,h("b",{class:"hero-num"},String(Math.round(top.best))),h("span",{class:"hero-unit"},NB+"кг")),gain>0?h("span",{class:"paper-gain"},"+"+gain+NB+"кг"):null),
      h("span",{class:"hero-sub"},bodyLift(ex)?"Максимум с весом тела":"Расчётный максимум на 1 повтор"),
      graph?h("span",{class:"hero-art paper-hero-chart",html:graph}):null,
      top.r?h("span",{class:"hero-cap"},"Лучший подход: "+setXR(top.w,top.r,ex)):null));
  } else {
    root.appendChild(h("section",{class:"paper-empty"},h("span",{class:"paper-feature-icon"},icon("steps")),h("h2",null,"Первый рекорд впереди"),h("p",null,"Запиши рабочие подходы, чтобы увидеть график силы."),btn("btn btn-primary","К тренировке",function(){selectTab("train");render();})));
  }
  var rest=bests.filter(function(o){return o!==top;}).slice(0,8);
  if(rest.length){
    root.appendChild(h("div",{class:"paper-section-head"},h("h2",null,"По упражнениям")));
    root.appendChild(h("div",{class:"paper-data-list"},rest.map(function(o){
      var x=findExercise(o.id).x,gain=Math.round(o.best)-Math.round(o.first||o.best);
      return btn("paper-data-row",[h("span",{class:"paper-feature-icon"},icon("bar")),h("span",{class:"paper-data-name"},h("b",null,x.name),h("small",null,bodyLift(x)?"С весом тела":"Расчётный максимум")),h("span",{class:"paper-data-value"},h("b",null,Math.round(o.best)+NB+"кг"),gain>0?h("small",{class:"paper-positive"},"+"+gain+NB+"кг"):null),icon("next","i-sm")],function(){go("ex/"+o.id);});
    })));
  }
  root.appendChild(h("div",{class:"paper-section-head"},h("div",null,h("h2",null,"История"),h("p",null,"Последние тренировки"))));
  if(!sessions.length){root.appendChild(h("p",{class:"paper-empty-history"},"Завершённые тренировки появятся здесь."));return;}
  root.appendChild(h("div",{class:"paper-data-list"},sessions.slice().reverse().slice(0,30).map(function(x){
    return h("div",{class:"paper-data-row"},h("span",{class:"paper-date"},h("b",null,new Date(x.at).getDate()),h("small",null,MONTHS[new Date(x.at).getMonth()])),
      h("span",{class:"paper-data-name"},h("b",null,x.name),h("small",null,dayLabel(x.at)+" · "+x.min+NB+"мин")),
      h("span",{class:"paper-data-value"},h("b",null,x.tonnage?big(x.tonnage)+NB+"кг":x.sets+NB+plural(x.sets,"подход","подхода","подходов")),h("small",null,x.tonnage?"Объём":"Рабочие подходы")));
  })));
}
function seriesFor(id){
  var weeks=[], f=findExercise(id);
  for(var w=1; w<=8; w++) weeks.push(0);
  for(var k in S.log){
    var q=k.split("|"), r=S.log[k];
    if(q[2]!==id || !isMaxSet(r)) continue;
    var wi=(+q[0])-1; if(wi<0 || wi>7) continue;
    weeks[wi]=Math.max(weeks[wi], f ? setMax(f.x, r) : e1rm(r.w, r.r));
  }
  return weeks.map(function(v){ return v ? Math.round(v) : null; });
}
function chartSVG(vals){
  var pts=[]; vals.forEach(function(v,i){ if(v!=null) pts.push([i,v]); });
  if(!pts.length) return null;
  var W=320, H=140, L=8, R=8, T=18, B=22;
  var ys=pts.map(function(p){ return p[1]; }), mn=Math.min.apply(null,ys), mx=Math.max.apply(null,ys);
  if(mx-mn<6){ mn-=3; mx+=3; }
  function X(i){ return L+(W-L-R)*i/7; }
  function Y(v){ return T+(H-T-B)*(1-(v-mn)/(mx-mn)); }
  var path=pts.map(function(p,i){ return (i?"L":"M")+X(p[0]).toFixed(1)+" "+Y(p[1]).toFixed(1); }).join(" ");
  var area=path+" L"+X(pts[pts.length-1][0]).toFixed(1)+" "+(H-B)+" L"+X(pts[0][0]).toFixed(1)+" "+(H-B)+" Z";
  var said=pts.map(function(p){ return "неделя "+(p[0]+1)+": "+p[1]+" кг"; }).join(", ");
  var s='<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Расчётный максимум по неделям. '+said+'">';
  s+='<path class="chart-area" d="'+area+'"/><path class="chart-line" d="'+path+'"/>';
  var run=0;
  pts.forEach(function(p){ var pr=p[1]>run; if(pr) run=p[1]; s+='<circle class="'+(pr?"chart-pr":"chart-dot")+'" cx="'+X(p[0]).toFixed(1)+'" cy="'+Y(p[1]).toFixed(1)+'" r="'+(pr?4.5:3)+'"/>'; });
  for(var i=0;i<8;i++) s+='<text class="chart-x" x="'+X(i).toFixed(1)+'" y="'+(H-5)+'" text-anchor="middle">'+(i+1)+'</text>';
  [pts[0], pts.length>1 ? pts[pts.length-1] : null].forEach(function(p, n){
    if(!p) return;
    var anchor=X(p[0])<40 ? "start" : X(p[0])>W-40 ? "end" : "middle";
    s+='<text class="chart-y" x="'+X(p[0]).toFixed(1)+'" y="'+(Y(p[1])-10).toFixed(1)+'" text-anchor="'+anchor+'">'+p[1]+'</text>';
  });
  return s+'</svg>';
}

function renderExercise(root, id){
  var f=findExercise(id);
  if(!f){ go(""); return; }
  var x=f.x, ph=phase(S.week), n=setsForWeek(x.sets, S.week);
  root.appendChild(pageHead(x.name, null, {back:true}));
  root.appendChild(h("dl",{class:"facts"},
    fact("План", f.active?n+NB+"×"+NB+x.reps:"Нет в плане этой недели"),
    fact("Запас до отказа", (isMaintenance()?x.rir:ph.rir)+NB+"повт."),
    fact("Мышца", MUSCLE(x.muscle))));
  if(x.cue) root.appendChild(h("p",{class:"cue"}, x.cue));
  if(f.active)root.appendChild(btn("swap-entry swap-details",[icon("again","i-sm"),"Заменить упражнение",icon("next","i-sm")],function(){openConstructor(f.di,f.slot);}));

  if(exactGuide(x))root.appendChild(guideButton(x.id));
  else root.appendChild(h("p",{class:"fine"},NO_VARIANT_GUIDE));
  if(askOn()) root.appendChild(h("div",{class:"ask-link"}, btn("link", ["Спросить про упражнение", icon("next","i-sm")], function(){ openAsk({exercise:x.name, id:x.id, variant:!exactGuide(x), cue:x.cue}); })));
  var restV=restFor(x);
  root.appendChild(h("section",{class:"group"},
    h("div",{class:"stepper"},
      h("div",{class:"stepper-label"}, "Отдых", S.restEx[id]!=null ? btn("link link-small","по умолчанию", function(){ delete S.restEx[id]; save(); render(); }) : null),
      h("div",{class:"stepper-ctl"},
        btn("step", icon("minus"), function(){ S.restEx[id]=Math.max(0, restV-15); save(); render(); }, {"aria-label":"Меньше отдыха, сейчас "+restLabel(restV), "data-fk":"rest-ex-"}),
        h("b",{class:"stepper-val"}, restLabel(restV)),
        btn("step", icon("plus"), function(){ S.restEx[id]=Math.min(600, restV+15); save(); render(); }, {"aria-label":"Больше отдыха, сейчас "+restLabel(restV), "data-fk":"rest-ex+"})))));
  var series=seriesFor(id), svg=chartSVG(series);
  if(svg){
    root.appendChild(h("section",{class:"group"},
      h("h2",{class:"section-title"}, "Расчётный максимум по неделям"),
      h("div",{class:"chart-wrap", html:svg})));
  }
  var hist=[];
  for(var w=8; w>=1 && hist.length<4; w--){
    for(var d=0; d<S.program.days.length; d++){
      var sets=[];
      for(var si=0; si<8; si++){ var r=S.log[lkey(w,d,id,si)]; if(isWork(r)) sets.push(setXR(r.w,r.r,x)); }
      if(sets.length) hist.push(h("div",{class:"row"}, h("span",{class:"row-label"},"Неделя"+NB+w), h("span",{class:"row-value row-sets"}, sets.join(", "))));
    }
  }
  if(hist.length) root.appendChild(h("section",{class:"group"}, h("h2",{class:"section-title"},"Последние подходы"), h("div",{class:"rows"},hist)));
  if(f.active&&!hasHistory(id)) root.appendChild(btn("btn btn-quiet", "Подобрать стартовый вес", function(){ openFinder(x); }));
}

/* ---------- exercise constructor ---------- */

var SWAP_EQ={bb:"Штанга",db:"Гантели",kb:"Гиря",cable:"Блок",machine:"Тренажёр",bw:"Вес тела"};
function loggedExercise(w,di,id){
  var key=w+"|"+di+"|"+id+"|";
  return Object.keys(S.log).some(k=>k.startsWith(key)&&S.log[k]&&S.log[k].done);
}
function slotActive(di,w,slot){return slot<planFor(di,w).length;}
function editableSlot(di,w,slot){
  var list=dayExercises(di,w),x=list[slot];
  return !!x&&slotActive(di,w,slot)&&!doneDays(w)[di]&&!loggedExercise(w,di,x.id);
}
function constructorChoices(di,slot,scope){
  var base=S.program.days[di]?.exercises[slot], results=new Map();
  if(!base||!S.profile)return [];
  var end=scope==="once"?S.week:8;
  for(var w=S.week;w<=end;w++){
    if(!editableSlot(di,w,slot))continue;
    var list=dayExercises(di,w), current=list[slot], others=list.filter((_,i)=>i!==slot);
    var main=!list.slice(0,slot).some(e=>e.muscle===current.muscle);
    FORGE.exerciseAlternatives(S.profile,current,others,{original:base,main:main}).forEach(function(option){
      var x=option.exercise;
      if(loggedExercise(w,di,x.id))return;
      // Restoring the original restores its own prescription, not an
      // accumulated adjustment from repeated swaps.
      if(x.id===base.id) x=base;
      var item=results.get(x.id);
      if(!item){item={id:x.id,option:option,changes:[],score:option.score};results.set(x.id,item);}
      item.changes.push({week:w,x:x,before:current});
    });
  }
  return [...results.values()].sort((a,b)=>b.score-a.score||b.changes.length-a.changes.length||a.changes[0].x.name.localeCompare(b.changes[0].x.name,"ru"));
}
function openConstructor(di,slot){
  if(busy||!S.program.days[di]||!S.program.days[di].exercises[slot])return;
  var base=S.program.days[di].exercises[slot], current=dayExercises(di,S.week)[slot];
  var scope="cycle", selected=null;
  function choices(){return constructorChoices(di,slot,scope);}
  function redraw(keep){
    var old=document.querySelector(".constructor-scroll"), y=keep&&old?old.scrollTop:0;
    renderSheet();var next=document.querySelector(".constructor-scroll");if(next)next.scrollTop=y;
  }
  function view(){
    var items=choices(), chosen=items.find(a=>a.id===selected), thisWeek=editableSlot(di,S.week,slot);
    var lock=doneDays(S.week)[di]||loggedExercise(S.week,di,current.id);
    var description=lock?"В этой тренировке уже есть записи. Её не меняем; можно заменить упражнение в следующих незавершённых неделях."
      : !slotActive(di,S.week,slot)?"В этой фазе упражнение не выполняется. Можно заменить его в следующих неделях.":null;
    return h("div",{class:"exercise-constructor"},
      h("div",{class:"constructor-scroll"},
      h("div",{class:"constructor-sheet-heading"},h("span",{class:"paper-eyebrow"},"КОНСТРУКТОР · "+S.program.days[di].name),
        h("h2",{class:"sheet-title"},"Заменить упражнение")),
      h("div",{class:"swap-source"},h("span",{class:"fine"},"Сейчас · "+MUSCLE(current.muscle)),h("b",null,current.name),
        h("span",{class:"swap-source-meta"},setsForWeek(current.sets,S.week)+NB+"×"+NB+current.reps+" · неделя "+S.week)),
      description?h("p",{class:"swap-info",role:"status"},description):null,
      h("div",{class:"swap-scopes",role:"group","aria-label":"Когда заменить"},
        btn("swap-scope"+(scope==="cycle"?" is-on":""),"До конца цикла",function(){scope="cycle";selected=null;redraw(false);},{"aria-pressed":String(scope==="cycle"),"data-fk":"swap-scope-cycle"}),
        btn("swap-scope"+(scope==="once"?" is-on":""),"Только этот день",function(){scope="once";selected=null;redraw(false);},{"aria-pressed":String(scope==="once"),disabled:!thisWeek?true:null,"data-fk":"swap-scope-once"})),
      h("p",{class:"fine"},"Учитываем инвентарь, уровень, цель, ограничения и другие упражнения дня. Рабочие подходы целевой мышцы не сокращаем; вес подбирается для нового движения. Недели с записями или без упражнения пропускаем."),
      h("h3",{class:"swap-section-title"},"Подходящие альтернативы"),
      items.length?h("div",{class:"swap-options"},items.map(function(item,i){
        var c=item.changes[0],x=c.x,a=item.option, on=selected===item.id;
        var label=x.id===base.id?"Исходное упражнение":a.accent?"Акцент на "+MUSCLE(x.muscle).toLowerCase():a.samePattern?"Похожее движение":"Та же целевая мышца";
        return btn("swap-option"+(on?" is-on":""),[
          h("div",{class:"swap-option-head"},h("span",{class:"swap-badge"+(a.accent?" is-accent":"")},label),on?icon("tick","i-sm"):i===0?h("span",{class:"swap-recommend"},"Лучшее совпадение"):null),
          h("b",{class:"swap-name"},x.name),
          h("span",{class:"swap-meta"},(a.equipment||[]).map(k=>SWAP_EQ[k]||k).join(" / ")+(a.accent?" · основная: "+MUSCLE(x.primaryMuscle):"")),
          h("span",{class:"swap-dose"},h("b",null,setsForWeek(x.sets,c.week)+NB+"×"+NB+x.reps),h("small",null,"Нед. "+item.changes.map(t=>t.week).join(", "))),
          a.accent?h("span",{class:"swap-context"},"Многосуставное движение: нагрузка распределяется между мышцами."):null
        ],function(){selected=item.id;redraw(true);},{"aria-pressed":String(on),"data-fk":"swap-option-"+item.id});
      })):h("div",{class:"swap-empty"},h("b",null,"Подходящих замен нет"),h("p",null,"Не предлагаем движения, которые нарушают твои ограничения, уже есть в этом дне или меняют выполненную тренировку. Оставь исходное упражнение или пересмотри инвентарь в настройках.")),
      chosen?h("div",{class:"swap-preview",role:"status"},h("b",null,"Как изменится план"),
        chosen.changes.map(c=>h("div",{class:"swap-preview-row"},h("span",null,"Неделя "+c.week),
          h("span",null,setsForWeek(c.before.sets,c.week)+" × "+c.before.reps+" → "+setsForWeek(c.x.sets,c.week)+" × "+c.x.reps))),
        h("p",{class:"fine"},"Сохраняем целевой объём в подходах. Фактическое усилие зависит от веса и техники; не переноси прежний рабочий вес автоматически.")):null),
      h("div",{class:"swap-actions"},
        chosen?h("div",{class:"swap-selection-summary"},h("b",null,chosen.changes[0].x.name),
          h("span",null,setsForWeek(chosen.changes[0].before.sets,chosen.changes[0].week)+" × "+chosen.changes[0].before.reps+" → "+setsForWeek(chosen.changes[0].x.sets,chosen.changes[0].week)+" × "+chosen.changes[0].x.reps)):null,
        btn("btn btn-primary","Применить замену",function(){
          if(busy)return;
          var fresh=choices().find(a=>a.id===selected);
          if(!fresh){redraw(true);return;}
          fresh.changes.forEach(function(c){
            var key=swapKey(c.week,di,slot);
            if(c.x.id===base.id)delete S.swaps[key];else S.swaps[key]={base:base.id,x:c.x};
            if(c.week===S.week&&di===S.day&&S.focus===c.before.id)S.focus=c.x.id;
          });
          refreshRestNext();save();closeSheet(true);
          if(route().startsWith("ex/"))go("");reveal="auto";render();announce("Замена сохранена");
        },{disabled:!chosen?true:null,"data-fk":"swap-apply"}),
        btn("btn btn-quiet","Отмена",function(){closeSheet();})));
  }
  openSheet(view,"Конструктор упражнений");
}

/* ---------- screens: program ---------- */

function renderProgram(root){
  var prog=S.program, p=S.profile;
  root.appendChild(pageHead("Программа", splitTitle()+" · "+prog.days.filter(playableDay).length+NB+"×"+NB+p.minutes+NB+"мин", {back:true}));
  var vols=[], mxv=1;
  for(var w=1; w<=8; w++){ var t=0; prog.days.forEach(function(_, di){ planFor(di, w).forEach(function(q){ t+=q.n; }); }); vols.push(t); mxv=Math.max(mxv,t); }
  root.appendChild(h("figure",{class:"weeks", "aria-label":"Подходов в неделю по неделям цикла: "+vols.join(", ")},
    vols.map(function(v, i){
      var w=i+1, cls=w<S.week ? "is-past" : w===S.week ? "is-now" : "";
      return h("span",{class:"wk "+cls+(!isMaintenance()&&(w===3||w===5||w===7||w===8) ? " gap" : "")},
        h("i",{style:"height:"+Math.round(8+v/mxv*24)+"px"}), h("small",null, String(w)));
    })));
  root.appendChild(h("p",{class:"weeks-cap"}, "Объём по неделям"));
  root.appendChild(h("section",{class:"group"},
    h("ol",{class:"phases"}, phasesForProgram().map(function(f){
      var on=S.week>=f.from && S.week<=f.to;
      return h("li",{class:"phase"+(on?" is-on":"")+(S.week>f.to?" is-past":"")},
        h("span",{class:"phase-weeks"}, f.from===f.to ? String(f.from) : f.from+"–"+f.to),
        h("div",null, h("b",null,f.name), h("p",null,f.text)));
    }))));
  root.appendChild(h("section",{class:"group constructor-plan"},
    h("h2",{class:"section-title"},"Конструктор программы"),
    h("p",{class:"fine constructor-lead"},"Неделя "+S.week+" · выбери упражнение, чтобы подобрать альтернативу. Выполненные подходы не меняются."),
    prog.days.map(function(d,di){
      if(!playableDay(d))return null;
      var full=dayExercises(di,S.week), active=planFor(di,S.week).map(q=>q.x.id);
      return h("div",{class:"day-plan"},
        h("h3",null,d.name),
        h("ul",null,full.map(function(x,slot){
          var on=active.includes(x.id);
          return h("li",{class:"constructor-item"},btn("constructor-line",[
            h("span",null,h("b",null,x.name),h("small",null,on?MUSCLE(x.muscle):"В другой фазе цикла · "+MUSCLE(x.muscle))),
            h("span",{class:"constructor-prescription"},(on?setsForWeek(x.sets,S.week):x.sets)+NB+"×"+NB+x.reps,icon("next","i-sm"))],
            function(){openConstructor(di,slot);},{"aria-label":"Заменить: "+x.name,"data-fk":"swap-"+di+"-"+slot}));
        })));
    })));
  var vol={};
  prog.days.forEach(function(_,di){planFor(di,S.week).forEach(function(q){vol[q.x.muscle]=(vol[q.x.muscle]||0)+q.n;});});
  var keys=Object.keys(vol).filter(function(k){return vol[k]>0;}).sort(function(a,b){return vol[b]-vol[a];});
  var mx=keys.length ? vol[keys[0]] : 1;
  root.appendChild(h("section",{class:"group"},
    h("h2",{class:"section-title"},"Подходов в неделю "+S.week),
    h("div",{class:"volume"}, keys.map(function(k){
      return h("div",{class:"vol"}, h("span",{class:"vol-name"}, MUSCLE(k)), h("span",{class:"vol-bar","aria-hidden":"true"}, h("i",{style:"transform:scaleX("+(vol[k]/mx).toFixed(3)+")"})), h("b",{class:"vol-n"}, vol[k]));
    }))));
  root.appendChild(h("section",{class:"prose"},
    h("h2",{class:"section-title"},isMaintenance()?"Как поддерживать форму":"Как прибавлять"),
    h("p",null, prog.progression),
    (prog.notes||[]).map(function(t){ return h("p",null,t); })));
  if(prog.skipped && prog.skipped.length){
    root.appendChild(h("section",{class:"prose"},
      h("h2",{class:"section-title"},"Без упражнений"),
      h("p",null, "Для этих мышц нет безопасных упражнений с твоим инвентарём: "+prog.skipped.map(MUSCLE).join(", ").toLowerCase()+".")));
  }
  if(prog.limitNotes && prog.limitNotes.length){
    root.appendChild(h("section",{class:"prose"},
      h("h2",{class:"section-title"},"Ограничения"),
      prog.limitNotes.map(function(l){ return [h("h3",null,l.title), h("p",null,l.note)]; })));
  }
}

/* ---------- screens: settings ---------- */

var LEVEL_RU={beg:"Новичок", int:"Средний", adv:"Опытный"};
var GOAL_RU={hyp:"Набрать мышцы", cut:"Сбросить жир", str:"Стать сильнее", hybrid:"Сила и масса", maintain:"Поддерживать форму"};
var ACT_RU={sed:"Сидячая работа", light:"Немного хожу", mod:"Много хожу", high:"Физический труд"};
var SCHEME_RU={auto:"Подобрать за меня", full:"Фулбади", ul:"Верх и низ", ppl:"Жим, тяга, ноги", bro_ant:"Сплит, грудь с бицепсом", bro_syn:"Сплит, грудь с трицепсом", upper:"Только верх"};

function renderSettings(root){
  var p=S.profile;
  function row(label, value, onclick){
    return h("button",{class:"row", type:"button", onclick:onclick},
      h("span",{class:"row-label"}, label), h("span",{class:"row-value"}, value), icon("next","i-sm"));
  }
  function listOf(a, map){ return a && a.length ? a.length+" "+plural(a.length,"пункт","пункта","пунктов") : "нет"; }
  root.appendChild(pageHead("Настройки", null, {back:true}));
  root.appendChild(h("section",{class:"group"},
    h("h2",{class:"section-title"},"Ты"),
    h("div",{class:"rows"},
      row("Пол, возраст, рост, вес", (p.sex==="f"?"Ж":"М")+", "+p.age+", "+p.height+", "+fmt(p.weight), function(){ editStep("about"); }),
      row("Процент жира", p.bodyfat ? fmt(p.bodyfat)+NB+"%" : "не указан", function(){ editStep("bodyfat"); }),
      row("Вне зала", (ACT_RU[p.activity]||"")+(p.dailySteps!=null?" · "+big(p.dailySteps)+" шагов":""), function(){ editStep("activity"); }))));
  root.appendChild(h("section",{class:"group"},
    h("h2",{class:"section-title"},"Тренировки"),
    h("div",{class:"rows"},
      row("Опыт", LEVEL_RU[p.level], function(){ editStep("level"); }),
      row("Цель", GOAL_RU[p.goal], function(){ editStep("goal"); }),
      row("Дни и время", p.days+NB+"×"+NB+p.minutes+NB+"мин", function(){ editStep("time"); }),
      row("Схема", schemeName(p), function(){ editStep("scheme"); }),
      row("Зал", p.equipment.length===EQUIP.length ? "всё есть" : p.equipment.length+" из "+EQUIP.length, function(){ editStep("gym"); }),
      row("Здоровье", listOf((p.limits||[]).concat(p.redflags||[])), function(){ editStep("health"); }),
      row("Акцент", p.emphasis && p.emphasis.length ? p.emphasis.length+" "+plural(p.emphasis.length,"группа","группы","групп") : "нет", function(){ editStep("emphasis"); }))));
  root.appendChild(h("section",{class:"group"},
    h("h2",{class:"section-title"},"Питание"),
    h("div",{class:"rows"},
      row("Ограничения в еде", listOf(p.restrictions), function(){ editStep("food"); }))));
  var restRows=[["comp","Базовые упражнения"],["iso","Изоляция"],["warm","Разминка"]].map(function(t){
    var v=S.restCfg[t[0]];
    return h("div",{class:"stepper"},
      h("div",{class:"stepper-label"}, t[1]),
      h("div",{class:"stepper-ctl"},
        btn("step", icon("minus"), function(){ S.restCfg[t[0]]=Math.max(0, v-15); save(); render(); }, {"aria-label":t[1]+": меньше, сейчас "+restLabel(v), "data-fk":"rest-"+t[0]+"-"}),
        h("b",{class:"stepper-val"}, restLabel(v)),
        btn("step", icon("plus"), function(){ S.restCfg[t[0]]=Math.min(600, v+15); save(); render(); }, {"aria-label":t[1]+": больше, сейчас "+restLabel(v), "data-fk":"rest-"+t[0]+"+"})));
  });
  root.appendChild(h("section",{class:"group"},
    segField("Тема", [["auto","Авто"],["light","Светлая"],["dark","Тёмная"]], S.theme||"auto",
      function(v){ S.theme=v; applyTheme(); save(); render(); })));
  if(ASK_URL) root.appendChild(h("section",{class:"group"},
    segField("Помощник", [["on","Вкл"],["off","Выкл"]], S.ask==="off" ? "off" : "on", function(v){ S.ask=v; save(); render(); }),
    h("p",{class:"fine"}, "Вопросы и фото отправляются в Google Gemini или Cloudflare Workers AI.")));
  root.appendChild(guideSettings());
  var nEx=Object.keys(S.restEx).length;
  root.appendChild(h("section",{class:"group"},
    h("h2",{class:"section-title"},"Отдых"),
    restRows,
    restPushSettings(),
    nEx ? btn("link", "Сбросить отдых у "+nEx+" "+plural(nEx,"упражнения","упражнений","упражнений"), function(){ S.restEx={}; save(); render(); }) : null));
  root.appendChild(h("section",{class:"group group-actions"},
    btn("btn btn-quiet", "Пройти анкету заново", rerunWizard),
    btn("btn btn-quiet is-danger", "Удалить все данные", function(){
      confirmSheet({title:"Удалить все данные?", text:"Программа, питание и история тренировок сотрутся с этого телефона.", ok:"Удалить", danger:true, onOk:function(){
        if(S.restPushEnabled)disableRestPush(false);
        try{ localStorage.removeItem(KEY+"_broken"); sessionStorage.removeItem(KEY+"_tab"); }catch(e){}
        clearGuides(); clearChatData(); setIdCookie(null); S=fresh(); S.resetId=newId(); resetPending=true; mem=null; dropAwake(); applyTheme(); save(); go(""); render();
      }});
    })));
  root.appendChild(h("p",{class:"fine about"}, "Программа, питание и история хранятся только на этом телефоне."+(PING_URL ? " Чтобы считать пользователей, раз в день уходит анонимный номер установки." : "")));
}

/* ---------- install count: once a day a random install number goes to the proxy, nothing else ---------- */

var PING_URL=ASK_URL ? ASK_URL.replace(/\/?$/, "/")+"ping" : "", pinging=false, pingAfter=0;
// The proxy counts days in Moscow time, so the app does too.
function mskDay(){ return new Date(Date.now()+3*3600e3).toISOString().slice(0,10); }
function newId(){
  if(window.crypto && crypto.randomUUID) return crypto.randomUUID();
  var a=new Uint8Array(16); window.crypto.getRandomValues(a);
  return Array.prototype.map.call(a, function(b){ return (b+256).toString(16).slice(1); }).join("");
}
// The number also lives in a cookie. On iPhone «На экран Домой» copies cookies but not localStorage
// (iOS 17.2+), so the Home Screen app takes Safari's number and counts as the same install.
var ID_COOKIE="forge_uid", idSynced=false;
function setIdCookie(id){
  try{ document.cookie=ID_COOKIE+"="+(id||"")+"; Path="+location.pathname.replace(/[^\/]*$/, "")+"; Max-Age="+(id ? 31536000 : 0)+
    "; SameSite=Lax"+(location.protocol==="https:" ? "; Secure" : ""); }catch(e){}
}
function cookieId(){
  var m=(document.cookie||"").match(/(?:^|;\s*)forge_uid=([0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12})(?:;|$)/i);
  return m ? m[1] : null;
}
// Pings again the day the program is built, so «собрали программу» counts it.
function ping(){
  if(!PING_URL || !storageOk) return;
  if(!idSynced){ idSynced=true; if(!S.uid && (S.uid=cookieId())) save(); if(S.uid) setIdCookie(S.uid); }
  // After a failure wait 10 minutes, so a struggling server is not hit on every tap.
  if(pinging || navigator.onLine===false || Date.now()<pingAfter) return;
  var mark=mskDay()+(S.program ? "+" : "");
  if(S.seen===mark) return;
  if(!S.uid){ S.uid=newId(); save(); setIdCookie(S.uid); }
  pinging=true;
  fetch(PING_URL, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({id:S.uid, ready:!!S.program}), keepalive:true})
    .then(function(r){ pinging=false; if(r.ok){ S.seen=mark; save(); } else pingAfter=Date.now()+600e3; },
      function(){ pinging=false; pingAfter=Date.now()+600e3; });
}
document.addEventListener("visibilitychange", function(){ if(document.visibilityState==="visible") ping(); });
window.addEventListener("online", function(){ pingAfter=0; ping(); });

/* ---------- ask: questions and food photos go to the proxy in worker/, nothing else leaves the phone ---------- */

var chat=[], askDraft="", askImg=null, askBusy=false, askErr=null, askCtx=null, askGen=0, ASK_TERMS=3;
var ASK_ERR={offline:"Нет интернета.", net:"Сервер не ответил. Попробуй ещё раз.", timeout:"Сервер не ответил. Попробуй ещё раз.",
  rate:"Слишком много вопросов подряд. Подожди минуту.", busy:"Помощник занят. Попробуй через минуту.",
  limit:"Вопросы на сегодня закончились. Попробуй позже.",
  blocked:"На это ответить не могу.", size:"Фото слишком большое.", fail:"Не получилось. Попробуй ещё раз."};
// A new chat drops the conversation and any answer still on its way; the typed text and photo stay.
function newChat(){ chat=[]; askErr=null; askBusy=false; askCtx=null; askGen++; }
var photoGen=0;
function clearChatData(){
  newChat(); askDraft=""; askImg=null; photoGen++;
}
function askOn(){ return !!ASK_URL && S.ask!=="off"; }
function askBtn(){ return btn("icon-btn", icon("ask"), function(){ openAsk(null); }, {"aria-label":"Спросить"}); }
function headAct(){ return askOn() ? h("div",{class:"head-acts"}, askBtn(), gearBtn()) : gearBtn(); }
// null keeps the current conversation; a context about another exercise (or none, {}) starts a new one.
function openAsk(ctx){
  var was=askCtx && askCtx.exercise, now=ctx && ctx.exercise;
  if(ctx && was!==now) newChat();
  if(ctx || !chat.length) askCtx=ctx;
  go("ask");
}
// Photos are shrunk to 1024 px JPEG on the phone: faster to send, and far under the proxy limit.
function pickPhoto(){
  var gen=++photoGen;
  var inp=h("input",{type:"file", accept:"image/*", class:"sr-only", tabindex:"-1", "aria-hidden":"true"});
  inp.oncancel=function(){ inp.remove(); };
  inp.onchange=function(){
    var f=inp.files && inp.files[0]; inp.remove();
    if(!f || gen!==photoGen)return;
    var url=URL.createObjectURL(f), img=new Image();
    img.onload=function(){
      if(gen!==photoGen){ URL.revokeObjectURL(url); return; }
      var k=Math.min(1, 1024/Math.max(img.naturalWidth, img.naturalHeight)), c=document.createElement("canvas");
      c.width=Math.max(1, Math.round(img.naturalWidth*k)); c.height=Math.max(1, Math.round(img.naturalHeight*k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      var d=c.toDataURL("image/jpeg", .82);
      askImg={mime:"image/jpeg", data:d.slice(d.indexOf(",")+1), url:d}; askErr=null;
      render();
    };
    img.onerror=function(){ URL.revokeObjectURL(url); if(gen!==photoGen)return; askErr="Не получилось открыть фото."; render(); };
    img.src=url;
  };
  document.body.appendChild(inp);
  inp.click();
}
function askSend(text){
  var q=(text!=null ? text : askDraft).trim(), img=askImg;
  if(askBusy || (!q && !img)) return;
  var prior=chat.slice().reverse().find(m=>m.guides && m.guides.ids.length===1 && !m.guides.alternatives);
  var context=prior ? prior.guides.ids[0] : askCtx && askCtx.id;
  var variant=!prior && askCtx && askCtx.variant && !guideMentions(q).some(id=>id!==context);
  var local=img ? null : guideChoice(q,context);
  function localAnswer(){
    if(!local || !local.ids.length || local.alternatives)return false;
    var id=local.ids[0], found=findExercise(id);
    var adapted=variant && id===context;
    var cue=adapted ? askCtx.cue : found && exactGuide(found.x) && found.x.cue;
    var a=adapted ? [askCtx.exercise, cue, NO_VARIANT_GUIDE].filter(Boolean).join(" · ") : cue || GUIDE_NAMES[id];
    chat.push({r:"m",t:a,guides:adapted ? null : local,local:true});
    announce(a);
    return true;
  }
  if(navigator.onLine===false && local && local.ids.length && !local.alternatives){
    chat.push({r:"u",t:q});localAnswer();
    if(text==null)askDraft="";
    askErr=null;render();askScroll();return;
  }
  // The consent names where questions go; when that list changes, ASK_TERMS goes up and it is asked again.
  if(S.askOk!==ASK_TERMS){
    confirmSheet({title:"Отправить вопрос?", text:"Для ответа в Google Gemini или Cloudflare Workers AI отправляются вопрос, выбранное фото (если есть), цель тренировок, текущее упражнение и до 6 предыдущих сообщений этого чата. Полная программа, дневник тренировок и остальная анкета не отправляются.",
      ok:"Отправить", onOk:function(){ S.askOk=ASK_TERMS; save(); askSend(text); }});
    return;
  }
  var hist=chat.filter((m,i)=>!m.local && !(chat[i+1] && chat[i+1].local)).slice(-6).map(function(m){ return {r:m.r, t:m.r==="u" && m.img ? (m.t||"Фото блюда")+" [фото]" : m.t}; });
  var ctx={goal:S.profile ? GOAL_RU[S.profile.goal] : null, exercise:(prior && GUIDE_NAMES[context]) || (askCtx && askCtx.exercise) || null, guides:!img && !variant};
  chat.push({r:"u", t:q, img:img ? img.url : null});
  if(text==null) askDraft="";
  askImg=null; askBusy=true; askErr=null;
  // Leave the keyboard down while the answer comes, also right after the consent sheet.
  if(document.activeElement) document.activeElement.blur();
  pendingFocus=null;
  render(); askScroll();
  var gen=askGen;
  askFetch({terms:ASK_TERMS, q:q, img:img ? {mime:img.mime, data:img.data} : null, hist:hist, ctx:ctx}, function(err, a, guides){
    if(gen!==askGen) return;
    askBusy=false;
    if(!err){
      chat.push({r:"m",t:a,guides:img || variant ? null : guideChoice(q,context,a,guides)});
      announce(a);
    } else if(!["net","timeout","offline","busy","limit","rate"].includes(err) || !localAnswer()){
      // Put the question back so nothing typed or picked is lost.
      chat.pop(); askErr=Object.hasOwn(ASK_ERR,err)?ASK_ERR[err]:ASK_ERR.fail;
      if(!askDraft) askDraft=q;
      if(!askImg) askImg=img;
    }
    if(route()==="ask"){ render(); askScroll(); }
  });
}
function askFetch(payload, done){
  var ctl=window.AbortController ? new AbortController() : null;
  var timer=setTimeout(function(){ if(ctl) ctl.abort(); }, 35000);
  fetch(ASK_URL, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload), signal:ctl ? ctl.signal : undefined})
    .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ return {status:r.status, j:j||{}}; }); })
    .then(function(x){ clearTimeout(timer); if(x.status===200 && typeof x.j.a==="string" && x.j.a.trim() && x.j.a.length<=12000) done(null, x.j.a,x.j.guides); else done(typeof x.j.err==="string" && Object.hasOwn(ASK_ERR,x.j.err)?x.j.err:"fail"); },
      function(){ clearTimeout(timer); done(navigator.onLine===false ? "offline" : "net"); });
}
function askScroll(){
  const log=document.querySelector("#app .chat");
  if(!log)return;
  function align(){
    if(!log.isConnected)return;
    const tail=log.lastElementChild;
    const card=tail && tail.querySelector(".guide-card");
    log.scrollTop=log.scrollHeight;
    if(card && tail.offsetHeight>log.clientHeight){
      // Start at the answer so a long explanation isn't silently skipped.
      log.scrollTop+=tail.getBoundingClientRect().top-log.getBoundingClientRect().top-6;
    }
  }
  align();requestAnimationFrame(align);
}
function renderAsk(root){
  var ex=askCtx && askCtx.exercise;
  if(chat.some(m=>m.guides && m.guides.ids.length))root.classList.add("guide-chat");
  var empty=!chat.length && !askBusy && !askErr;
  root.appendChild(pageHead("Спросить", ex ? "Про «"+ex+"»" : null, {back:true,
    action:empty ? null : btn("icon-btn", icon("compose"), function(){
      newChat(); render();
      // The button is gone now, so hand focus to the title for VoiceOver and keyboards.
      var t=document.querySelector("#app .head-title"); if(t){ t.setAttribute("tabindex","-1"); t.focus(); }
    }, {"aria-label":"Новый чат"})}));
  var log=h("div",{class:"chat"});
  // Suggestions hide when a photo is attached: a tapped idea would send the photo.
  if(!chat.length && !askBusy && !askImg){
    log.appendChild(h("section",{class:"paper-ask-intro"},
      h("span",{class:"paper-ai-icon","aria-hidden":"true"},icon("ask")),
      h("span",{class:"paper-eyebrow"},"FORGE · ПОМОЩНИК"),
      h("h2",null,ex?"Разберём упражнение":"Чем помочь?"),
      h("p",null,ex?"Спроси про технику, нагрузку или замену упражнения.":"Спроси про тренировку, питание или восстановление.")));
    var ideas=ex?[["bar","Как делать правильно?",askCtx.variant?"Техника упражнения":"Техника и 3D-анимация"],["again","Чем заменить?","Альтернативные упражнения"]]:[["bar","Сколько отдыхать между подходами?","Тренировки и восстановление"],["bowl","Что съесть перед тренировкой?","Питание"]];
    log.appendChild(h("div",{class:"paper-ask-ideas"},ideas.map(function(idea){
      return btn("paper-idea",[h("span",{class:"paper-feature-icon"},icon(idea[0])),h("span",null,h("b",null,idea[1]),h("small",null,idea[2])),icon("next","i-sm")],function(){askSend(idea[1]);});
    }),ex?null:btn("paper-idea",[h("span",{class:"paper-feature-icon"},icon("photo")),h("span",null,h("b",null,"Фото блюда"),h("small",null,"Оценить калории и КБЖУ")),icon("next","i-sm")],pickPhoto)));
  }
  chat.forEach(function(m,index){
    if(m.r==="u") log.appendChild(h("div",{class:"msg msg-u"},
      m.img?h("img",{class:"msg-img",src:m.img,alt:"Фото к вопросу"}):null,
      m.t?h("p",null,m.t):null));
    else {
      var card=h("div",{class:"paper-answer"},h("div",{class:"paper-answer-label"},h("span",{class:"paper-feature-icon"},icon("ask")),"FORGE"),h("p",{class:"msg msg-m"},m.t));
      if(m.local){
        card.querySelector(".paper-answer-label").appendChild(h("small",null,"Гайд из библиотеки"));
        card.querySelector(".msg-m").setAttribute("data-local-guide","");
      }
      if(m.guides && m.guides.alternatives)card.classList.add("guide-alternatives");
      if(m.guides)m.guides.ids.forEach(id=>{
        const auto=index===chat.length-1 && !m.guides.alternatives;
        card.appendChild(guideButton(id,m.guides.focus,auto,GUIDE_NAMES[id]));
      });
      log.appendChild(card);
    }
  });
  if(askBusy) log.appendChild(h("div",{class:"paper-answer"},h("div",{class:"paper-answer-label"},h("span",{class:"paper-feature-icon"},icon("ask")),"FORGE"),h("p",{class:"msg msg-m msg-wait"},h("span",{"aria-hidden":"true"},"…"),h("span",{class:"sr-only"},"Ждём ответ"))));
  if(askErr) log.appendChild(h("p",{class:"msg-err paper-ask-error",role:"alert"},askErr));
  root.appendChild(log);

  var send=btn("send", icon("up"), function(){ askSend(); }, {"aria-label":"Отправить", disabled:askBusy || (!askDraft.trim() && !askImg) ? "" : null});
  var ta=h("textarea",{class:"ask-input", rows:"1", maxlength:"600", placeholder:askImg ? "Вопрос к фото" : "Напиши вопрос…", enterkeyhint:"send",
    "aria-label":"Вопрос", "data-fk":"ask-q"});
  ta.value=askDraft;
  function grow(){ ta.style.height="auto"; ta.style.height=Math.min(ta.scrollHeight, 132)+"px"; }
  ta.oninput=function(){ askDraft=ta.value; send.disabled=askBusy || (!askDraft.trim() && !askImg); grow(); };
  ta.onkeydown=function(e){ if(e.key==="Enter" && !e.shiftKey && !e.isComposing){ e.preventDefault(); askSend(); } };
  root.appendChild(h("div",{class:"ask-bar"},
    askImg ? h("div",{class:"att"},
      h("img",{src:askImg.url, alt:"Выбранное фото"}),
      btn("att-x", icon("close","i-sm"), function(){ photoGen++; askImg=null; render(); }, {"aria-label":"Убрать фото"})) : null,
    h("div",{class:"ask-row"},
      btn("icon-btn", icon("photo"), pickPhoto, {"aria-label":askImg ? "Заменить фото" : "Добавить фото"}),
      ta, send),h("p",{class:"paper-ask-privacy"},"История тренировок остаётся на устройстве.")));
  requestAnimationFrame(grow);
}

/* ---------- questionnaire ---------- */

var LIMITS=[["low_back","Поясница"],["knee","Колени"],["shoulder","Плечи"],["elbow","Локти"],["wrist","Запястья"],["hip","Тазобедренный сустав"],["hernia","Грыжа в прошлом"]];
var REDFLAGS=[["rest_pain","Боль в покое или ночью"],["numb","Онемение, прострелы"],["acute","Свежая травма, операция"],["bulge","Боль в паху при кашле"],["lock","Сустав заклинивает"]];
var EQUIP=[["bb","Штанга"],["db","Гантели"],["cable","Блоки"],["machine","Тренажёры"],["bw","Турник и брусья"],["kb","Гиря"]];
var EMPH=[["chest","Грудь"],["lats","Спина"],["sdelt","Плечи"],["biceps","Бицепс"],["triceps","Трицепс"],["quads","Ноги"],["glutes","Ягодицы"],["core","Пресс"]];
var FOOD=[
  ["Диета", [["vegetarian","Вегетарианство"],["vegan","Веганство"],["pescatarian","Пескетарианство"],["halal","Без свинины"],["no_beef","Без говядины"],["poultry","Без птицы"],["no_honey","Без мёда"],["no_supplements","Без спортпита"]]],
  ["Аллергены", [["milk_allergy","Молоко"],["egg","Яйца"],["peanut","Арахис"],["treenut","Древесные орехи"],["soy","Соя"],["fish","Рыба"],["shellfish","Ракообразные и моллюски"],["crustaceans","Ракообразные"],["molluscs","Моллюски"],["wheat","Пшеница"],["sesame","Кунжут"],["mustard","Горчица"],["celery","Сельдерей"],["sulfites","Сульфиты"],["lupin","Люпин"],["sunflower","Подсолнечник"],["legumes","Бобовые"]]],
  ["Непереносимость / состояние", [["lactose","Лактоза"],["gluten","Глютен"],["celiac","Целиакия"],["fodmap","Низкий FODMAP"]]]
];

function schemeOptions(days){
  var out=[["auto","Подобрать за меня"]];
  var legs=FORGE.splitOptionsFor(days, true);
  if(legs.indexOf("full")>=0) out.push(["full","Фулбади"]);
  if(legs.indexOf("ul")>=0) out.push(["ul","Верх и низ"]);
  if(legs.indexOf("ppl")>=0) out.push(["ppl","Жим, тяга, ноги"]);
  if(legs.indexOf("bro_ant")>=0 || legs.indexOf("bro_syn")>=0) out.push(["split","Сплит по группам"]);
  if(FORGE.splitOptionsFor(days, false).indexOf("upper")>=0) out.push(["upper","Только верх"]);
  return out;
}
function schemeValid(s, days){
  if(!s || s==="auto") return true;
  if(s==="upper") return FORGE.splitOptionsFor(days,false).indexOf("upper")>=0;
  return FORGE.splitOptionsFor(days,true).indexOf(s)>=0;
}
function nutgoalFor(goal){ return {cut:"cut", hyp:"recomp", str:"maintain", hybrid:"maintain", maintain:"maintain"}[goal]||"maintain"; }

function chips(list, arr, onChange){
  return h("div",{class:"chips"}, list.map(function(o){
    var on=arr.indexOf(o[0])>=0;
    return h("button",{class:"chip"+(on?" is-on":""), type:"button", "aria-pressed":String(on),
      onclick:function(){ var i=arr.indexOf(o[0]); if(i>=0) arr.splice(i,1); else arr.push(o[0]); buzz(6); save(); if(onChange) onChange(); renderWizardBody(); }}, on ? icon("tick","i-chip") : null, o[1]);
  }));
}
function options(list, value, onPick, label){
  return h("div",{class:"options", role:"radiogroup", "aria-label":label||null}, list.map(function(o){
    var on=value===o[0];
    return h("button",{class:"option"+(on?" is-on":""), type:"button", role:"radio", "aria-checked":String(on),
      onclick:function(){ onPick(o[0]); }},
      h("span",{class:"option-label"}, o[1]), o[2] ? h("span",{class:"option-meta"}, o[2]) : null, on ? icon("tick","i-sm option-tick") : null);
  }));
}
function numField(id, label, unit, mode, d, err){
  var inp=h("input",{class:"num-input", id:"f-"+id, type:"text", inputmode:mode, autocomplete:"off", enterkeyhint:"next",
    value:d[id]!=null ? fmt(d[id]) : "", "aria-invalid":err?"true":null, "aria-describedby":err?"e-"+id:null});
  inp.oninput=function(){ d[id]=num(inp.value); save(); };
  inp.onkeydown=function(e){
    if(e.key!=="Enter") return;
    e.preventDefault();
    var all=[].slice.call(document.querySelectorAll(".num-input")), i=all.indexOf(inp);
    if(i>=0 && i<all.length-1) all[i+1].focus(); else { inp.blur(); wizNext(); }
  };
  // The error sits outside the label, so it is read once, as the description.
  return h("div",{class:"num-field"+(err?" is-error":"")},
    h("label",{class:"num-label", for:"f-"+id},
      h("span",{class:"field-label"}, label),
      h("span",{class:"num-wrap"}, inp, h("span",{class:"num-unit"}, unit))),
    err ? h("span",{class:"field-error", id:"e-"+id, role:"alert"}, err) : null);
}

function boundedIntField(id,label,unit,d,min,max,optional){
  var value=d[id], err=wizErr[id];
  var inp=h("input",{class:"num-input",id:"f-"+id,type:"text",inputmode:"numeric",autocomplete:"off",enterkeyhint:"done",
    value:value!=null&&Number.isFinite(value)?String(value):"",placeholder:optional?"Не знаю":"", "aria-invalid":err?"true":null,"aria-describedby":err?"e-"+id:null});
  inp.oninput=function(){
    var raw=inp.value.trim();d[id]=!raw?null:/^\d+$/.test(raw)?Number(raw):NaN;
    var valid=optional&&d[id]===null || Number.isInteger(d[id])&&d[id]>=min&&d[id]<=max;
    if(valid&&wizErr[id]){delete wizErr[id];inp.removeAttribute("aria-invalid");inp.removeAttribute("aria-describedby");
      var wrapper=inp.closest(".num-field");wrapper.classList.remove("is-error");var error=wrapper.querySelector(".field-error");if(error)error.remove();}
    save();
  };
  inp.onkeydown=function(e){if(e.key==="Enter"){e.preventDefault();inp.blur();wizNext();}};
  return h("div",{class:"num-field "+(id==="minutes"?"duration-field":"steps-field")+(err?" is-error":"")},
    h("label",{class:"num-label",for:"f-"+id},h("span",{class:"field-label"},label),
      h("span",{class:"num-wrap"},inp,h("span",{class:"num-unit"},unit))),
    h("p",{class:"fine"},optional?"Необязательно, от "+min+" до "+big(max):"От "+min+" до "+max+" "+unit),
    err?h("p",{class:"field-error",id:"e-"+id,role:"alert"},err):null);
}
function pickTrainingGoal(d,key){
  var current=d.goal;
  if(key==="hyp"||key==="str"){
    if(current==="hybrid")d.goal=key==="hyp"?"str":"hyp";
    else if(current===key)d.goal=null;
    else if(current==="hyp"||current==="str")d.goal="hybrid";
    else d.goal=key;
  }else d.goal=current===key?null:key;
  if(d.goal&&!d.nutgoalSet)d.nutgoal=nutgoalFor(d.goal);
  wizErr={};buzz(6);save();renderWizardBody();
}
function trainingGoals(d){
  var choices=[["hyp","Набрать мышцы","Объём и рост мышц"],["str","Стать сильнее","Увеличение рабочих весов"],["cut","Сбросить жир","Сохранение мышц при снижении веса"],["maintain","Поддерживать форму","Без обязательного роста нагрузки"]];
  return h("div",{class:"goal-options",role:"group","aria-label":"Цель тренировок"},choices.map(function(c){
    var on=d.goal===c[0]||(d.goal==="hybrid"&&(c[0]==="hyp"||c[0]==="str"));
    return h("button",{class:"option goal-option"+(on?" is-on":""),type:"button","aria-pressed":String(on),"data-fk":"goal-"+c[0],onclick:function(){pickTrainingGoal(d,c[0]);}},
      h("span",{class:"goal-copy"},c[1],h("small",null,c[2])),h("span",{class:"goal-state","aria-hidden":"true"},on?icon("tick","i-sm"):null));
  }));
}
function productRestrictions(d){
  var panel=h("details",{class:"food-exclusions"}), count=h("p",{class:"fine"}), list=h("div",{class:"chips","aria-label":"Исключить продукты"}), field=h("input",{class:"food-search",type:"search",placeholder:"Найти продукт…","aria-label":"Поиск продуктов",autocomplete:"off"});
  function update(){
    var q=field.value.toLowerCase().replace(/ё/g,"е").trim(), selected=d.restrictions.filter(k=>typeof k==="string"&&k.startsWith("no:"));
    count.textContent="Выбрано продуктов: "+selected.length;
    list.replaceChildren();
    var items=FORGE.foodCatalog.filter(f=>!q||f.ru.toLowerCase().replace(/ё/g,"е").includes(q));
    items.sort((a,b)=>Number(selected.includes("no:"+b.id))-Number(selected.includes("no:"+a.id)));
    items.forEach(function(f){
      var key="no:"+f.id,on=d.restrictions.includes(key);
      list.appendChild(h("button",{class:"chip"+(on?" is-on":""),type:"button","aria-pressed":String(on),onclick:function(){
        var i=d.restrictions.indexOf(key);if(i>=0)d.restrictions.splice(i,1);else d.restrictions.push(key);
        save();buzz(6);update();
      }},on?icon("tick","i-chip"):null,f.ru));
    });
    if(!items.length)list.appendChild(h("p",{class:"fine"},"Нет такого продукта в каталоге. Он не добавляется в автоматически составленное меню."));
  }
  field.oninput=update;panel.append(h("summary",null,"Исключить конкретные продукты"),field,count,list);
  update();return panel;
}
var wizErr={};
var STEPS={
  about:{title:"О себе", body:function(d){
    return [
      segField("Пол", [["m","Мужской"],["f","Женский"]], d.sex, function(v){ d.sex=v; save(); renderWizardBody(); }),
      h("div",{class:"num-grid"},
        numField("age","Возраст","лет","numeric",d,wizErr.age),
        numField("height","Рост","см","numeric",d,wizErr.height),
        numField("weight","Вес","кг","decimal",d,wizErr.weight)),
      wizErr.sex ? h("p",{class:"field-error", role:"alert", tabindex:"-1"}, wizErr.sex) : null];
  }, check:function(d){
    var e={};
    if(!d.sex) e.sex="Выбери пол: от него зависит расчёт калорий.";
    if(!(d.age>=14 && d.age<=80)) e.age="От 14 до 80";
    if(!(d.height>=130 && d.height<=220)) e.height="От 130 до 220";
    if(!(d.weight>=35 && d.weight<=200)) e.weight="От 35 до 200";
    return e;
  }},
  bodyfat:{title:"Процент жира", lead:"Если знаешь, калории посчитаются точнее. Не знаешь — оставь пустым.", body:function(d){
    return h("div",{class:"num-grid"}, numField("bodyfat","Жир","%","decimal",d,wizErr.bodyfat));
  }, check:function(d){ return d.bodyfat!=null && !(d.bodyfat>3 && d.bodyfat<60) ? {bodyfat:"От 4 до 59"} : {}; }},
  level:{title:"Опыт тренировок", auto:true, body:function(d){
    return options([["beg","Новичок","меньше года"],["int","Средний","1–4 года"],["adv","Опытный","больше 4 лет"]], d.level, function(v){ d.level=v; wizNext(); }, "Опыт тренировок");
  }, check:function(d){ return d.level ? {} : {x:1}; }},
  goal:{title:"Цель", lead:"Мышцы и силу можно выбрать вместе. Снижение жира и поддержание — отдельные режимы.", body:function(d){
    return [trainingGoals(d),d.goal==="hybrid"?h("p",{class:"goal-explain"},"Выбраны сила + масса: комбинированная программа."):null,
      wizErr.goal?h("p",{class:"field-error",role:"alert",tabindex:"-1"},wizErr.goal):null];
  }, check:function(d){ return Object.hasOwn(GOAL_RU,d.goal) ? {} : {goal:"Выбери цель."}; }},
  time:{title:"Сколько тренируешься", body:function(d){
    if(d.minutes===undefined)d.minutes=60;
    return [
      segField("Дней в неделю", [[2,"2"],[3,"3"],[4,"4"],[5,"5"],[6,"6"]], d.days, function(v){ d.days=v; if(!schemeValid(d.scheme,v)) d.scheme="auto"; save(); renderWizardBody(); }),
      boundedIntField("minutes","Минут за тренировку","мин",d,20,180,false),
      wizErr.time?h("p",{class:"field-error",role:"alert",tabindex:"-1"},wizErr.time):null];
  }, check:function(d){ var e={};if(!Number.isInteger(d.days)||d.days<2||d.days>6)e.time="Выбери число дней.";if(!Number.isInteger(d.minutes)||d.minutes<20||d.minutes>180)e.minutes="Введи целое число от 20 до 180.";return e; }},
  scheme:{title:"Схема", body:function(d){
    var sel=d.scheme==="bro_ant"||d.scheme==="bro_syn" ? "split" : (d.scheme||"auto");
    var out=[options(schemeOptions(d.days||3), sel, function(v){
      d.scheme = v==="split" ? (d.scheme==="bro_syn" ? "bro_syn" : "bro_ant") : v; save(); renderWizardBody(); })];
    var subs=[];
    if(sel==="split") subs.push(segField("Грудь в один день", [["bro_ant","с бицепсом"],["bro_syn","с трицепсом"]], d.scheme, function(v){ d.scheme=v; save(); renderWizardBody(); }));
    if(sel==="upper" && upperSplitValid("bro_ant", d.days||3)){
      var how=d.upperSplit ? "groups" : "whole";
      subs.push(segField("Как делить верх", [["whole","Целиком"],["groups","По группам"]], how, function(v){
        d.upperSplit = v==="groups" ? (d.upperSplit||"bro_ant") : null; save(); renderWizardBody(); }));
      if(how==="groups") subs.push(segField("Грудь в один день", [["bro_ant","с бицепсом"],["bro_syn","с трицепсом"]], d.upperSplit, function(v){ d.upperSplit=v; save(); renderWizardBody(); }));
    }
    if(subs.length){
      out=out.concat(subs);
      var last=subs[subs.length-1];
      setTimeout(function(){ var app=$("app"), r=last.getBoundingClientRect(), lim=app.getBoundingClientRect().bottom-120; if(r.bottom>lim) app.scrollBy({top:r.bottom-lim, behavior:reduceMotion()?"auto":"smooth"}); }, 0);
    }
    return out;
  }, check:function(){ return {}; }},
  gym:{title:"Что есть в зале", body:function(d){
    if(!d.equipment) d.equipment=EQUIP.map(function(o){ return o[0]; });
    return [chips(EQUIP, d.equipment), wizErr.gym ? h("p",{class:"field-error", role:"alert", tabindex:"-1"}, wizErr.gym) : null];
  }, check:function(d){ return d.equipment && d.equipment.length ? {} : {gym:"Отметь хотя бы что-то одно."}; }},
  health:{title:"Здоровье", body:function(d){
    d.limits=d.limits||[]; d.redflags=d.redflags||[];
    return [
      h("div",{class:"field"}, h("div",{class:"field-label"},"Беспокоит"), chips(LIMITS, d.limits)),
      h("div",{class:"field"}, h("div",{class:"field-label"},"Есть прямо сейчас"), chips(REDFLAGS, d.redflags))];
  }, check:function(){ return {}; }},
  emphasis:{title:"Что подтянуть", lead:"На этих мышцах будет больше подходов.", body:function(d){
    d.emphasis=d.emphasis||[];
    return chips(EMPH, d.emphasis);
  }, check:function(){ return {}; }},
  activity:{title:"Вне зала", lead:"Учитываем движение отдельно от запланированных тренировок.", body:function(d){
    return [options([["sed",ACT_RU.sed],["light",ACT_RU.light],["mod",ACT_RU.mod],["high",ACT_RU.high]],d.activity,function(v){d.activity=v;save();renderWizardBody();},"Бытовая активность"),
      boundedIntField("dailySteps","Среднее число шагов вне тренировок","шагов",d,0,50000,true),
      h("p",{class:"fine"},"Если не знаешь, оставь поле пустым. Расход оценим по уровню активности."),
      wizErr.activity?h("p",{class:"field-error",role:"alert",tabindex:"-1"},wizErr.activity):null];
  }, check:function(d){var e={};if(!Object.hasOwn(ACT_RU,d.activity))e.activity="Выбери уровень активности.";if(d.dailySteps!=null&&(!Number.isInteger(d.dailySteps)||d.dailySteps<0||d.dailySteps>50000))e.dailySteps="От 0 до 50 000 шагов.";return e;}},
  food:{title:"Что нельзя в еде", lead:"Отметь аллергены или исключи конкретные продукты из каталога.", body:function(d){
    d.restrictions=d.restrictions||[];
    return FOOD.map(function(g){return h("div",{class:"field"},h("div",{class:"field-label"},g[0]),chips(g[1],d.restrictions),g[0]==="Аллергены"?h("p",{class:"fine"},"Рыба исключается отдельно."):null);}).concat([
      productRestrictions(d),
      h("p",{class:"fine"},"При аллергии проверяй состав и возможные следы аллергенов на упаковке. FORGE не гарантирует отсутствие перекрёстного контакта.")]);
  }, check:function(){return {};}}
};
var FLOW=["about","level","goal","time","scheme","gym","health","activity","food"];

function startWizard(){
  S.draft={}; S.wq=0; S.edit=null; S.rerun=false; S.step="wizard"; wizErr={}; save(); go(""); render();
}
function rerunWizard(){
  if(guardSession("Заверши её, прежде чем пересобирать программу.", rerunWizard)) return;
  S.draft=JSON.parse(JSON.stringify(S.profile)); S.wq=0; S.edit=null; S.rerun=true; S.rerunFrom=route(); S.step="wizard"; wizErr={}; save(); go(""); render();
}
function editStep(id){
  if(PROGRAM_STEPS[id] && guardSession("Заверши её, прежде чем менять программу.", function(){ editStep(id); })) return;
  S.draft=JSON.parse(JSON.stringify(S.profile)); S.edit=id; S.step="wizard"; wizErr={}; save(); go(""); render();
}
function wizStepId(){ return S.edit || FLOW[S.wq]; }
function wizNext(){
  var id=wizStepId(), err=STEPS[id].check(S.draft);
  wizErr=err;
  if(Object.keys(err).length){
    renderWizardBody();
    var bad=wizBodyEl.querySelector('[aria-invalid="true"]') || wizBodyEl.querySelector(".field-error");
    if(bad) try{ bad.focus({preventScroll:false}); }catch(e){ bad.focus(); }
    return;
  }
  if(S.edit){
    if(PROGRAM_STEPS[id]&&Object.keys(S.swaps).length){
      confirmSheet({title:"Пересобрать программу?",text:"Изменение тренировочных настроек обновит подбор упражнений и сбросит индивидуальные замены. История подходов сохранится.",ok:"Пересобрать", cancel:"Отмена",onOk:function(){applyEdit(id);}});
    }else applyEdit(id);
    return;
  }
  if(S.wq<FLOW.length-1){ S.wq++; save(); render(); return; }
  finishWizard();
}
function wizBack(){
  wizErr={};
  if(S.edit){ S.edit=null; S.draft={}; S.step="app"; save(); go("settings"); render(); return; }
  if(S.wq>0){ S.wq--; save(); render(); return; }
  if(S.rerun){ var from=S.rerunFrom||""; S.rerun=false; S.rerunFrom=null; S.draft={}; S.step="app"; save(); go(from); render(); return; }
  S.step="welcome"; save(); render();
}

function upperSplitValid(u, days){ return !!u && FORGE.splitOptionsFor(days, false).indexOf(u)>=0; }
function buildProgram(p){
  var split=p.scheme==="upper" ? (upperSplitValid(p.upperSplit, p.days) ? p.upperSplit : "upper") : (p.scheme||"auto");
  S.swaps={};
  S.program=FORGE.generateProgram({level:p.level, days:p.days, minutes:p.minutes, goal:p.goal, legs:p.scheme!=="upper",
    emphasis:p.emphasis||[], equipment:p.equipment, limits:p.limits||[], split:split});
}
function profileFrom(d){
  return {sex:d.sex, age:d.age, height:d.height, weight:d.weight, bodyfat:d.bodyfat||null,
    level:d.level, goal:d.goal, days:d.days, minutes:d.minutes, scheme:d.scheme||"auto",
    upperSplit:d.scheme==="upper" && upperSplitValid(d.upperSplit, d.days) ? d.upperSplit : null,
    equipment:d.equipment && d.equipment.length ? d.equipment : EQUIP.map(function(o){ return o[0]; }),
    limits:d.limits||[], redflags:d.redflags||[], emphasis:d.emphasis||[],
    activity:d.activity||"light", dailySteps:Number.isInteger(d.dailySteps)&&d.dailySteps>=0&&d.dailySteps<=50000?d.dailySteps:null, nutgoal:d.nutgoal||nutgoalFor(d.goal), nutgoalSet:!!d.nutgoalSet, meals:d.meals||4, restrictions:d.restrictions||[]};
}
function archiveLog(){
  for(var k in S.log){
    var q=k.split("|"), r=S.log[k];
    if(r && r.done) S.past.push({id:q[2], si:q[3], w:r.w, r:r.r, t:r.t||null, done:true, at:r.at||0});
  }
  S.log={}; S.cycle=(S.cycle||1)+1;
}
function finishWizard(){
  var p=profileFrom(S.draft);
  if(S.program) archiveLog();
  S.profile=p; buildProgram(p); regenNutrition();
  S.week=1; S.day=0; S.focus=null; S.session=null; S.rest=null;
  S.draft={}; S.wq=0; S.rerun=false; selectTab("train");
  S.step=p.redflags.length ? "redflag" : "app";
  save(); go(""); render();
}
var PROGRAM_STEPS={level:1, goal:1, time:1, scheme:1, gym:1, health:1, emphasis:1};
var FOOD_STEPS={about:1, bodyfat:1, activity:1, food:1, time:1};
function applyEdit(id){
  var p=profileFrom(S.draft);
  if(id==="goal" && !S.draft.nutgoalSet) p.nutgoal=nutgoalFor(p.goal);
  if(!schemeValid(p.scheme, p.days)) p.scheme="auto";
  S.profile=p;
  if(PROGRAM_STEPS[id]){
    buildProgram(p);
    // With fewer days the open day may be gone or already done: take the first open one.
    if(!playableDay(S.program.days[S.day]) || doneDays(S.week)[S.day]) advance(S.week, -1);
    if(S.day>=S.program.days.length) S.day=0;
    S.focus=null;
  }
  if(FOOD_STEPS[id] || id==="goal") regenNutrition();
  S.edit=null; S.draft={};
  S.step=p.redflags.length && id==="health" ? "redflag" : "app";
  save(); if(S.step==="app") go("settings"); render();
}

var wizBodyEl=null;
function renderWizard(root){
  var id=wizStepId(), st=STEPS[id];
  var pos=S.edit ? null : (S.wq+1)/FLOW.length;
  root.appendChild(h("header",{class:"wiz-head"},
    btn("icon-btn", icon(S.edit || (S.wq===0 && S.rerun) ? "close" : "back"), wizBack, {"aria-label":S.edit || (S.wq===0 && S.rerun) ? "Отмена" : "Назад"}),
    pos!=null ? h("div",{class:"progress", role:"progressbar", "aria-label":"Шаг "+(S.wq+1)+" из "+FLOW.length, "aria-valuemin":"0", "aria-valuemax":String(FLOW.length), "aria-valuenow":String(S.wq+1)},
      h("i",{style:"transform:scaleX("+pos.toFixed(3)+")"})) : h("div",{class:"progress-spacer"})));
  root.appendChild(h("h1",{class:"wiz-title"}, st.title));
  if(st.lead) root.appendChild(h("p",{class:"wiz-lead"}, st.lead));
  wizBodyEl=h("div",{class:"wiz-body"});
  root.appendChild(wizBodyEl);
  renderWizardBody();
  if(!st.auto || S.edit){
    var last=!S.edit && S.wq===FLOW.length-1;
    root.appendChild(h("div",{class:"bottom-action"}, btn("btn btn-primary", S.edit ? "Сохранить" : last ? (S.rerun ? "Пересобрать программу" : "Собрать программу") : "Дальше", wizNext)));
  }
}
function renderWizardBody(){
  if(!wizBodyEl) return;
  var st=STEPS[wizStepId()], fk=wizBodyEl.contains(document.activeElement) ? focusKey(document.activeElement) : null;
  wizBodyEl.innerHTML="";
  put(wizBodyEl, st.body(S.draft));
  if(fk) refocus(wizBodyEl, fk);
}

/* ---------- screens: welcome and red flag ---------- */

function renderWelcome(root){
  root.appendChild(h("section",{class:"welcome"},
    h("h1",{class:"welcome-name"}, "FORGE"),
    h("div",{class:"welcome-bar", html:barSVG(102.5, {w:402, len:470, h:96, cls:"bleed", label:""})}),
    h("p",{class:"welcome-line"}, "Программа на 8 недель и рацион под тебя. Без регистрации.")));
  root.appendChild(h("div",{class:"bottom-action"}, btn("btn btn-primary", "Пройти анкету", startWizard)));
}
var RF_RU={}; REDFLAGS.forEach(function(o){ RF_RU[o[0]]=o[1]; });
function renderRedflag(root){
  root.appendChild(h("section",{class:"redflag"},
    h("h1",{class:"wiz-title"}, "Сначала к врачу"),
    h("ul",{class:"flag-list"}, (S.profile.redflags||[]).map(function(k){ return h("li",null, RF_RU[k]||k); })),
    h("p",{class:"wiz-lead"}, "Сходи к травматологу или спортивному врачу. Программа сохранена. Это не медицинская рекомендация.")));
  root.appendChild(h("div",{class:"bottom-action stack"},
      btn("btn btn-primary", "Врач разрешил тренироваться", function(){ S.step="app"; save(); render(); }),
      btn("link link-center", "Изменить ответы", function(){ editStep("health"); })));
}

/* ---------- render ---------- */

var lastView=null;
function viewKey(){
  if(S.step!=="app") return S.step+":"+(S.edit||S.wq);
  return route() || S.tab;
}
function render(){
  if(S.step==="app" && !S.program) S.step="welcome";
  if(S.step==="summary" && S.summary==null) S.step="app";
  var root=$("app"); if(!root) return;
  var key=viewKey(), same=key===lastView, y=root.scrollTop, oldChat=root.querySelector(".chat"), chatY=oldChat?oldChat.scrollTop:0;
  var act=document.activeElement, fk=pendingFocus || (act && ($("app").contains(act) || $("dock").contains(act)) ? focusKey(act) : null);
  pendingFocus=null;
  disposeGuides();
  root.innerHTML="";
  root.className="view-"+(S.step!=="app" ? S.step : key.split("/")[0]);
  if(S.step==="welcome") renderWelcome(root);
  else if(S.step==="wizard") renderWizard(root);
  else if(S.step==="redflag") renderRedflag(root);
  else if(S.step==="summary") renderSummary(root);
  else {
    var r=route();
    if(r==="program") renderProgram(root);
    else if(r==="settings") renderSettings(root);
    else if(r==="food-details") renderFoodDetails(root);
    else if(r==="ask" && askOn()) renderAsk(root);
    else if(r.indexOf("ex/")===0) renderExercise(root, r.slice(3));
    else if(S.tab==="food") renderFood(root);
    else if(S.tab==="progress") renderProgress(root);
    else renderTrain(root);
  }
  renderDock();
  root.scrollTop=same?y:0;
  var newChat=root.querySelector(".chat"); if(newChat && same)newChat.scrollTop=chatY;
  if(!same && key==="train") reveal="auto";
  if(reveal) revealActive(reveal);
  reveal=null;
  renderTopbar();
  // Only logging on the same screen moves focus on by itself; elsewhere a vanished control
  // just loses focus as before.
  if(fk && !sheetFn && !refocus(document.body, fk) && same && /^(go-|puck-|val-|act-|rest-)/.test(fk)) focusNext();
  lastView=key;
  syncViewport();
  ping();
}
// The control that had focus is gone (a set was logged, rest ended): go to what comes next.
function focusNext(){
  var el=S.rest ? document.querySelector("#dock .skip") : document.querySelector("#app .act .go");
  if(el){ try{ el.focus({preventScroll:true}); }catch(e){ el.focus(); } }
}
// iOS-style inline title once the large title has scrolled away.
function updateTopbar(){
  var bar=$("topbar"), head=document.querySelector("#app .head");
  if(!bar) return;
  if(!head || S.step!=="app"){ bar.className=""; return; }
  var r=head.querySelector(".head-title").getBoundingClientRect();
  bar.className=r.top<$("app").getBoundingClientRect().top ? "is-on" : "";
}
function renderTopbar(){
  var bar=$("topbar"); if(!bar) return;
  bar.innerHTML="";
  var head=document.querySelector("#app .head");
  if(!head || S.step!=="app"){ bar.className=""; return; }
  var title=head.querySelector(".head-title").textContent, week=head.querySelector(".week"), hasBack=!!head.querySelector(".back-btn");
  bar.appendChild(h("div",{class:"topbar-in"},
    hasBack ? h("button",{class:"icon-btn topbar-back", type:"button", tabindex:"-1", onclick:back}, icon("back")) : null,
    h("button",{class:"topbar-title", type:"button", tabindex:"-1", onclick:function(){ var app=$("app"); try{ app.scrollTo({top:0, behavior:reduceMotion()?"auto":"smooth"}); }catch(e){ app.scrollTop=0; } }},
      h("b",null, title), week ? h("span",null, week.textContent) : null)));
  updateTopbar();
}
$("app").addEventListener("scroll", updateTopbar, {passive:true});

// Keep the set you are doing above the dock: on entering the screen and after each set.
var reveal=null;
function revealActive(behavior){
  var el=document.querySelector(".act, .set.next"); if(!el) return;
  var app=$("app"), r=el.getBoundingClientRect(), bounds=app.getBoundingClientRect();
  var limit=bounds.bottom-12, top=bounds.top+60;
  if(r.bottom>limit || r.top<top){
    var target=app.scrollTop+r.bottom-limit;
    if(r.top-(r.bottom-limit)<top && r.height<=limit-top) target=app.scrollTop+r.top-top;
    try{ app.scrollTo({top:Math.max(0,target), behavior:reduceMotion() ? "auto" : behavior}); }catch(e){ app.scrollTop=Math.max(0,target); }
  }
}

document.addEventListener("touchend", unlockAudio, {capture:true, passive:true});
document.addEventListener("click", unlockAudio, true);
document.addEventListener("keydown", function(e){ if(e.key==="Escape" && sheetFn) closeSheet(); });
window.addEventListener("resize",onViewportChange,{passive:true});
if(window.visualViewport){ visualViewport.addEventListener("resize",onViewportChange,{passive:true}); visualViewport.addEventListener("scroll",onViewportChange,{passive:true}); }
document.addEventListener("focusin",onViewportChange);
document.addEventListener("focusout",onViewportChange);
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")onViewportChange();});
window.addEventListener("pageshow",onViewportChange);
if(window.ResizeObserver){new ResizeObserver(setDockSpace).observe($("dock"));}
try{ history.scrollRestoration="manual"; }catch(e){}
applyTheme();
if(!storageOk) storageWarning();
liveEl=h("div",{class:"sr-only", "aria-live":"polite", "data-live":""});
document.body.appendChild(liveEl);
window.FORGE_UI={render:render, state:function(){ return S; }};
render();
if(S.rest || S.session) tick();
syncRestPush(true);
})();
