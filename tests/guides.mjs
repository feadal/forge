import assert from "node:assert/strict";
import {readFileSync as read,statSync} from "node:fs";
import vm from "node:vm";
import engine from "../src/engine.js";
import worker from "../worker/src/index.js";
import {GUIDE_NAMES} from "../worker/src/guide-names.js";
import {guideReply} from "../worker/src/guides.js";
const env={GUIDE_NAMES};
vm.runInNewContext(read("src/guide-choice.js","utf8"),env);
const pick=(...args)=>JSON.parse(JSON.stringify(env.guideChoice(...args)));
for(const [q,id] of [
  ["Как делать жим лёжа узким хватом? Покажи технику.","close_grip_bench"],
  ["Как правильно делать присед в гакке?","hack_squat"],
  ["Как делать приседания с гирей?","kb_goblet_squat"],
  ["Как делать жим лёжа на наклонной с гантелями?","inc_db_press"]
]){
  assert.deepEqual(pick(q).ids,[id]);
  assert.deepEqual(pick(q,null,"Смотри технику",[{id,focus:"elbow"}]),{ids:[id],focus:"elbow"});
}
assert.equal(pick("Как делать жим лёжа узким хватом?").focus,"elbow");
assert.deepEqual(pick("Покажи присед с одной гирей",null,"",[{id:"kb_goblet_squat"}]).ids,["kb_goblet_squat"]);
assert.deepEqual(pick("Покажи жим штанги лёжа",null,"",[{id:"hack_squat"}]).ids,["flat_bb_bench"]);
assert.deepEqual(pick("Покажи присед со штангой на ящик",null,"",[{id:"back_squat"}]).ids,[]);
assert.deepEqual(pick("Покажи жим лёжа узким хватом, куда ставить кисти?",null,"",[{id:"close_grip_bench",focus:"elbow"}]).focus,"wrist");
assert.equal(engine.EX.length,58);
for(const {id,n} of engine.EX){
  assert.equal(GUIDE_NAMES[id],n);
  assert.deepEqual(pick("Как правильно делать "+n+"?").ids,[id],id);
  assert.deepEqual(pick("Как делать правильно?",id).ids,[id]);
  const path="guides/v32/"+id;
  assert(statSync(path+".mp4").size>1000);
  const {cues,points}=JSON.parse(read(path+".json"));
  assert(cues.length>=2);
  for(const {joint} of cues)assert(points[joint]);
  for(const track of Object.values(points)){
    assert.equal(track.length,96);
    assert(track.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)));
  }
}
assert.deepEqual(pick("Как делать жим лежа?").ids,["flat_bb_bench"]);
assert.deepEqual(pick("Куда разводить локти?", "ohp"),{ids:["ohp"],focus:"elbow"});
assert.deepEqual(pick("А кисти?", "ohp"),{ids:["ohp"],focus:"wrist"});
assert.deepEqual(pick("Как делать жим гантелей лежа?", "ohp").ids,["flat_db_press"]);
assert.deepEqual(pick("Покажи присед с гирей").ids,["kb_goblet_squat"]);
assert.deepEqual(pick("Как делать жим?","back_squat").ids,[]);
assert.deepEqual(pick("Как делать?").ids,[]);
assert.deepEqual(pick("Чем заменить жим лежа?","flat_bb_bench","Жим гантелей лёжа или отжимания на брусьях").ids,["flat_db_press","dip"]);
assert.deepEqual(pick("Покажи упражнение",null,null,[{id:"../../secrets"}]).ids,[]);
for(const q of ["Сколько подходов?","Сколько отдыхать?","Какой вес?","Болит локоть","Покажи калории","Как делать без видео?"]){
  assert.deepEqual(pick(q,"ohp","",[{id:"ohp"}]).ids,[]);
}
assert.deepEqual(guideReply("Ок\n[[guide:../../x:wrist]]\n[[guide:__proto__:wrist]]",true),{a:"Ок"});
assert.deepEqual(guideReply("Ок\n[[guide:ohp:wrist]]",false),{a:"Ок"});
const origin="https://example.test";
let prompt="";
const mock={GLOBAL_LIMITER:{idFromName:x=>x,get:()=>({fetch:async()=>new Response(null,{status:204})})},ALLOWED_ORIGINS:origin,MODELS:"@cf/test",GEMINI_API_KEY:"test",
 AI:{run:async (_,body)=>{prompt=body.messages[0].content;return {response:"Смотри на локти.\n[[guide:ohp:elbow]]"};}}};
async function chat(guides,img){
 const request=new Request(origin+"/",{method:"POST",headers:{Origin:origin},body:JSON.stringify({terms:3,q:"Как делать?",ctx:{exercise:"Жим штанги стоя",guides},img})});
 const reply=await worker.fetch(request,mock);
 assert.equal(reply.status,200);
 return reply.json();
}
assert.deepEqual(await chat(true),{a:"Смотри на локти.",guides:[{id:"ohp",focus:"elbow"}]});
assert(prompt.includes("ohp Жим штанги стоя"));
assert.deepEqual(await chat(false),{a:"Смотри на локти."});
assert(!prompt.includes("[[guide:"));
assert.deepEqual(await chat(true,{mime:"image/jpeg",data:"YQ=="}),{a:"Смотри на локти."});
assert(!prompt.includes("[[guide:"));
console.log("Passed: 58 exercises, metadata, guide routing, Worker response, photo and legacy clients.");
