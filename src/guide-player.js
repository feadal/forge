/* Guide media is fetched whole and played as a Blob. Range requests don't enter the shell cache. */
const GUIDE_CACHE="forge-guides-v32";
const guideJobs=new Map();
let guideGeneration=0, guideDownload=null;
function guideURL(id,ext){
  if(!Object.hasOwn(GUIDE_NAMES,id))throw Error("Unknown exercise");
  return new URL("./guides/v32/"+id+"."+ext,location.href).href;
}
async function guideCache(){
  try{return await caches.open(GUIDE_CACHE);}catch(_){return null;}
}
// A corrupted cached file must not crash the whole UI or allocate unbounded memory.
function validGuideMeta(data){
  if(!data || typeof data!=="object" || !data.points || typeof data.points!=="object" ||
     !Array.isArray(data.cues) || !data.cues.length || data.cues.length>32)return false;
  const keys=Object.keys(data.points);
  if(!keys.length || keys.length>32)return false;
  if(!keys.every(k=>/^[a-z]+(?:\.[LR])?$/.test(k) && Object.hasOwn(guideLabels,k.split(".")[0]) &&
    Array.isArray(data.points[k]) && data.points[k].length===96 &&
    data.points[k].every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=-1000&&v<=2000))))return false;
  return data.cues.every(c=>c && typeof c.joint==="string" && Object.hasOwn(data.points,c.joint) &&
    typeof c.text==="string" && c.text.trim() && c.text.length<=500);
}
async function guideBytes(response,max){
  const declared=response.headers.get("Content-Length");
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>max)){
    if(response.body)void response.body.cancel().catch(()=>{});
    throw Error("Oversized guide");
  }
  if(!response.body)throw Error("Empty guide");
  const reader=response.body.getReader(), chunks=[];
  let size=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>max){void reader.cancel().catch(()=>{});throw Error("Oversized guide");}
      chunks.push(value);
    }
    const bytes=new Uint8Array(size);let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    return bytes;
  }finally{reader.releaseLock();}
}
async function decodeGuide(response,ext){
  if(response.status!==200)throw Error("Guide unavailable");
  const bytes=await guideBytes(response,ext==="mp4"?2*1024*1024:64*1024);
  if(ext==="mp4"){
    if(!/^video\/mp4(?:;|$)/i.test(response.headers.get("Content-Type")||"") || bytes.length<12 ||
       String.fromCharCode(...bytes.slice(4,8))!=="ftyp")throw Error("Invalid MP4");
    return {value:new Blob([bytes],{type:"video/mp4"}),bytes,type:"video/mp4"};
  }
  const value=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
  if(!validGuideMeta(value))throw Error("Invalid guide metadata");
  return {value,bytes,type:"application/json"};
}
async function loadGuide(id){
  if(guideJobs.has(id))return guideJobs.get(id);
  const generation=guideGeneration;
  const job=(async()=>{
    const cache=await guideCache();
    const [data,video]=await Promise.all(["json","mp4"].map(async ext=>{
      const url=guideURL(id,ext);
      const hit=cache && await cache.match(url).catch(()=>null);
      if(hit){
        try{return (await decodeGuide(hit,ext)).value;}
        catch(_){await cache.delete(url).catch(()=>{});}
      }
      const response=await fetch(url,{referrerPolicy:"no-referrer",redirect:"error"});
      const {value,bytes,type}=await decodeGuide(response,ext);
      if(cache && generation===guideGeneration)await cache.put(url,new Response(bytes,{headers:{"Content-Type":type}})).catch(()=>{});
      return value;
    }));
    return {data,video};
  })();
  guideJobs.set(id,job);
  try{return await job;}finally{guideJobs.delete(id);}
}
async function guideCount(ids){
  const cache=await guideCache();
  if(!cache)return null;
  const urls=new Set((await cache.keys().catch(()=>[])).map(req=>req.url));
  return ids.filter(id=>urls.has(guideURL(id,"mp4")) && urls.has(guideURL(id,"json"))).length;
}
function clearGuides(){
  guideGeneration++;
  guideDownload=null;
  try{return caches.delete(GUIDE_CACHE).catch(()=>false);}catch(_){return false;}
}
function guideSettings(){
  const all=Object.keys(GUIDE_NAMES),plan=[...new Set(Array.from({length:9-S.week},(_,i)=>S.week+i).flatMap(w=>S.program.days.flatMap((_,di)=>dayExercises(di,w).filter(exactGuide).map(e=>e.id))))].filter(id=>all.includes(id));
  const status=h("p",{class:"fine",role:"status"});
  const section=h("section",{class:"group"},h("h2",{class:"section-title"},"Техника без интернета"),status);
  const buttons=[];
  const update=async()=>{
    const count=await guideCount(all);
    if(guideDownload)return;
    status.textContent=count===null?"Хранилище недоступно. Ролики можно смотреть онлайн.":"На устройстве "+count+" из "+all.length+". Просмотренные ролики сохраняются автоматически.";
    buttons.forEach(b=>b.disabled=count===null);
  };
  async function download(ids){
    if(guideDownload)return;
    const token=guideGeneration;
    guideDownload={done:0,total:ids.length};
    for(const id of ids){
      if(token!==guideGeneration)return;
      try{await loadGuide(id);}catch(_){}
      if(token!==guideGeneration)return;
      guideDownload.done++;
      notify();
    }
    const saved=await guideCount(ids);
    if(token!==guideGeneration)return;
    guideDownload=null;
    notify(saved===ids.length?"Готово. Для просмотра без сети доступно "+saved+" из "+ids.length+".":"Сохранено "+(saved||0)+" из "+ids.length+". Проверь сеть и свободное место.");
  }
  function notify(message){
    const live=document.querySelector(".guide-settings");
    if(!live)return;
    live.querySelector("[role=status]").textContent=message||"Загрузка… "+guideDownload.done+" из "+guideDownload.total;
    live.querySelectorAll("button").forEach(b=>b.disabled=!!guideDownload);
  }
  section.classList.add("guide-settings");
  for(const [text,fn] of [["Скачать мою программу · "+plan.length,()=>download(plan)],["Скачать все · около 10 МБ",()=>download(all)],["Удалить скачанные ролики",async()=>{await clearGuides();update();}]]){
    const b=btn("link",text,fn);buttons.push(b);section.appendChild(b);
  }
  if(guideDownload){
    buttons.forEach(b=>b.disabled=true);
    status.textContent="Загрузка… "+guideDownload.done+" из "+guideDownload.total;
  }else update().catch(()=>{status.textContent="Хранилище недоступно";});
  return section;
}

const guideLabels={elbow:"Локти",wrist:"Кисти",grip:"Хват",knee:"Колени",chest:"Корпус",pelvis:"Таз",hip:"Бёдра",shoulder:"Плечи",sole:"Стопы",ankle:"Стопы",lumbar:"Поясница",head:"Голова"};
const guidePlayers=new Set();
function disposeGuides(){
  guidePlayers.forEach(clean=>clean());
  guidePlayers.clear();
}
function guideButton(id,focus,auto=false,customTitle){
  const host=h("div",{class:"guide-host"});
  const open=btn("guide-open",[icon("bar"),h("span",null,customTitle||"Посмотреть технику в 3D"),icon("next","i-sm")],show);
  host.appendChild(open);
  async function show(){
    if(!host.isConnected || open.disabled)return;
    open.disabled=true;
    host.replaceChildren(h("p",{class:"fine",role:"status"},"Загружаю движение…"));
    try{
      const media=await loadGuide(id);
      if(!host.isConnected)return;
      mountGuide(host,id,focus,media);
    }catch(_){
      open.disabled=false;
      host.replaceChildren(h("p",{class:"fine"},navigator.onLine===false?"Ролик ещё не скачан. Открой его при подключении к сети.":"Не удалось открыть ролик. Проверь подключение и попробуй ещё раз."),open);
    }
  }
  if(auto)requestAnimationFrame(show);
  return host;
}

function mountGuide(host,id,focus,{video:blob,data}){
  const v=h("video",{playsinline:true,muted:true,loop:true,preload:"auto","aria-label":GUIDE_NAMES[id]});
  let url=null;
  v.muted=true;
  const title=h("div",{class:"guide-title"},h("strong",null,GUIDE_NAMES[id]),h("span",null,"3D"));
  const stage=h("div",{class:"guide-stage"},v);
  const canvas=h("canvas",{width:600,height:720,"aria-hidden":"true"});
  stage.appendChild(canvas);
  const ctx=canvas.getContext("2d");
  const hint=h("p",{class:"guide-hint"});
  const tabs=h("div",{class:"guide-tabs",role:"group","aria-label":"На что обратить внимание"});
  const time=h("span",null,"0:00 / 0:04");
  const play=btn("", "▶",toggle,{"aria-label":"Смотреть"});
  const speed=btn("", "1×",()=>{
    v.playbackRate=v.playbackRate===1?0.5:1;
    speed.textContent=v.playbackRate===1?"1×":"0,5×";
    speed.setAttribute("aria-label",v.playbackRate===1?"Замедлить вдвое":"Обычная скорость");
  },{"aria-label":"Замедлить вдвое"});
  const expand=btn("guide-expand","⛶",()=>{
    const big=card.classList.toggle("guide-large");
    expand.textContent=big?"×":"⛶";
    expand.setAttribute("aria-label",big?"Свернуть":"Развернуть");
    expand.setAttribute("aria-expanded",String(big));
    if(big)expand.focus({preventScroll:true});
  },{"aria-label":"Развернуть","aria-expanded":"false"});
  const seek=h("input",{type:"range",min:0,max:95,value:0,step:1,"aria-label":"Кадр упражнения"});
  seek.oninput=()=>{v.currentTime=+seek.value/24;draw(+seek.value);};
  const media=h("div",{class:"guide-media"},title,stage,seek,h("div",{class:"guide-controls"},play,time,speed,expand));
  const card=h("div",{class:"guide-card"+(id==="ohp"?" guide-press":"")},media,tabs,hint);
  const answer=host.closest(".paper-answer")?.querySelector(".msg-m");
  const original=answer && answer.textContent;
  const local=answer && answer.hasAttribute("data-local-guide");
  const controls=new Map(), part=key=>key.split(".")[0];
  const options=[];
  for(const {joint,text} of data.cues){
    const prev=options.find(o=>o.key===joint);
    if(prev)prev.text+=". "+text;
    else options.push({key:joint,text});
  }
  const add=kind=>{
    if(!kind || options.some(o=>part(o.key)===kind))return;
    const key=Object.keys(data.points).find(k=>part(k)===kind);
    if(key)options.push({key,text:"Следи за выделенной точкой во время движения."});
  };
  add(focus);
  if(options.length<3)add("chest");
  if(id==="ohp")options.sort((a,b)=>Number(a.key==="head")-Number(b.key==="head"));
  const chosen=options.find(o=>part(o.key)===focus);
  const visible=options.slice(0,3);
  if(chosen && !visible.includes(chosen))visible[2]=chosen;
  let active, raf=0, last=-1, disposed=false;
  function select(o){
    active=o;
    controls.forEach((b,key)=>b.setAttribute("aria-pressed",String(key===o.key)));
    hint.textContent=o.text;
    if(answer && !host.closest(".guide-alternatives")){
      answer.textContent=!local && o===(chosen||visible[0]) ? original : o.text;
    }
    draw(frame());
  }
  for(const o of visible){
    const b=btn("",guideLabels[part(o.key)],()=>select(o));
    controls.set(o.key,b);
    tabs.appendChild(b);
  }
  function frame(){return Math.min(95,Math.floor(v.currentTime*24));}
  function draw(i){
    last=i;
    const points=Object.hasOwn(data.points,active.key)?data.points[active.key]:null;
    if(!points || !points[i])return;
    const [x,y]=points[i],left=x<300;
    ctx.clearRect(0,0,600,720);
    ctx.lineWidth=3;ctx.strokeStyle="#ff8b52";ctx.setLineDash([5,7]);
    ctx.beginPath();
    for(let n=0;n<points.length;n++)ctx.lineTo(...points[n]);
    ctx.stroke();ctx.setLineDash([]);
    const label=guideLabels[part(active.key)];
    ctx.font="600 23px -apple-system, system-ui, sans-serif";
    const w=ctx.measureText(label).width+30;
    const tx=left?18:582-w,ty=Math.max(42,Math.min(id==="ohp"?412:670,y+(y>440?-90:90)));
    ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(tx+(left?w:0),ty);ctx.stroke();
    ctx.fillStyle="#1d2127ee";ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(tx,ty-22,w,44,12);else ctx.rect(tx,ty-22,w,44);
    ctx.fill();ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(label,tx+w/2,ty);
    ctx.beginPath();ctx.arc(x,y,11,0,2*Math.PI);ctx.fillStyle="#ff6926";ctx.fill();ctx.lineWidth=3;ctx.stroke();
    seek.value=i;
    seek.style.setProperty("--pos",i/95*100+"%");
    time.textContent="0:0"+Math.floor(i/24)+" / 0:04";
  }
  function update(){
    if(disposed)return;
    if(last!==frame())draw(frame());
    if(!v.paused)raf=requestAnimationFrame(update);
  }
  function toggle(){if(v.paused)v.play().catch(()=>{});else v.pause();}
  function state(){
    cancelAnimationFrame(raf);
    play.textContent=v.paused?"▶":"Ⅱ";
    play.setAttribute("aria-label",v.paused?"Смотреть":"Пауза");
    update();
  }
  function close(e){if(e.key==="Escape" && card.classList.contains("guide-large"))expand.click();}
  function cleanup(){
    if(disposed)return;
    disposed=true;cancelAnimationFrame(raf);
    document.removeEventListener("keydown",close);
    v.onerror=null;v.pause();v.removeAttribute("src");v.load();
    if(url)URL.revokeObjectURL(url);
    guidePlayers.delete(cleanup);
  }
  document.addEventListener("keydown",close);
  guidePlayers.add(cleanup);
  stage.onclick=toggle;
  v.onplay=()=>{
    document.querySelectorAll(".guide-stage video").forEach(other=>{if(other!==v)other.pause();});
    state();
  };
  v.onpause=state;
  v.onseeked=()=>draw(frame());
  v.onerror=()=>{
    cleanup();
    host.replaceChildren(h("p",{class:"fine"},"Видео недоступно. "+active.text),guideButton(id,focus,false,"Повторить"));
  };
  host.replaceChildren(card);
  select(chosen||visible[0]);
  url=URL.createObjectURL(blob);
  v.src=url;
  if(!reduceMotion())v.play().catch(state);
  const log=host.closest(".chat");
  if(log && host.closest(".paper-answer")===log.lastElementChild)askScroll();
}
