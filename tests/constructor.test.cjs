const assert=require("node:assert/strict");
const {EX,LIMITS,generateProgram,exerciseAlternatives,exerciseById}=require("../src/engine.js");
const all=["bb","db","kb","bw","machine","cable"];
const p={goal:"hyp",level:"int",minutes:75,equipment:all,limits:[]};
const bridge=exerciseById("hip_thrust");
const get=(p,x=bridge,others=[],c={})=>exerciseAlternatives(p,x,others,c);
const ids=x=>x.map(a=>a.exercise.id);
assert(ids(get(p)).includes("rdl"));
assert(ids(get(p)).includes("kb_bridge"));
assert(!ids(get(p)).includes("kb_swing"));
assert(!ids(get({...p,limits:["knee","low_back"]})).includes("rdl"));
assert(!ids(get({...p,limits:["knee","low_back"]})).includes("hack_squat"));
assert(!ids(get({...p,limits:["knee"]})).includes("kb_reverse_lunge"));
assert(!ids(get(p,bridge,[exerciseById("rdl")])).includes("rdl"));
assert(!ids(get(p,bridge,[exerciseById("rdl")])).includes("kb_rdl"));
assert(get({...p,equipment:["bb"],limits:["low_back","hip"]}).length===0);
assert(get({...p,redflags:["acute"]}).length===0);
assert(get({...p,limits:["shoulder"]},exerciseById("facepull")).length===0);
assert(get({...p,scheme:"upper"},bridge).length===0);
const accent=get(p).find(a=>a.exercise.id==="rdl");
assert.equal(accent.exercise.muscle,"glutes");
assert.equal(accent.exercise.primaryMuscle,"hams");
assert.equal(accent.exercise.sets,4);
const day=Array.from({length:5},(_,i)=>({...exerciseById(EX[i].id),sets:4}));
assert.equal(get(p,bridge,day).find(a=>a.exercise.id==="rdl").exercise.sets,bridge.sets);
assert.equal(get({...p,goal:"maintain"}).find(a=>a.exercise.id==="rdl").exercise.sets,bridge.sets);
const original=exerciseById("flat_bb_bench");
const fly=get(p,original).find(a=>a.exercise.id==="cable_fly");
assert.equal(fly.exercise.reps,"10–15");
assert.equal(fly.exercise.sets,4);
assert(!ids(get({...p,goal:"str"},original,[],{main:true})).includes("cable_fly"));
assert.equal(get({...p,goal:"str"},original,[],{main:false}).find(a=>a.exercise.id==="cable_fly").exercise.reps,"6–10");
assert.equal(get({...p,limits:["elbow"]},exerciseById("incline_db_curl")).find(a=>a.exercise.id==="cable_curl").exercise.reps,"12–20");
assert.equal(get({...p,limits:["knee"]},exerciseById("leg_press")).find(a=>a.exercise.id==="back_squat").exercise.name,"Присед со штангой на ящик");
let profiles=0, alternatives=0;
for(const goal of ["hyp","str","hybrid","cut","maintain"])
for(const level of ["beg","int","adv"])
for(const equipment of [all,["db"],["kb"],["bb","machine"],["bw","cable"]])
for(const limits of [[],...Object.keys(LIMITS).map(k=>[k]),["knee","hip","low_back"],["shoulder","elbow","wrist"]])
for(const minutes of [20,75]){
  const input={goal,level,equipment,limits,minutes,days:4,legs:true};
  const ban=new Set(limits.flatMap(k=>LIMITS[k].ban));
  const required=new Set(limits.map(k=>LIMITS[k].must).filter(Boolean));
  const plan=generateProgram(input);
  for(const d of plan.days)for(const [i,x] of d.exercises.entries()){
    const others=d.exercises.filter((_,j)=>i!==j);
    const candidates=get(input,x,others,{original:x,main:!d.exercises.slice(0,i).some(e=>e.muscle===x.muscle)});
    if(required.has(x.id))assert.equal(candidates.length,0);
    for(const {exercise:e,accent} of candidates){
      const def=EX.find(y=>y.id===e.id);
      assert(!ban.has(e.id));assert(def.eq.some(k=>equipment.includes(k)));
      assert(!def.skilled||level!=="beg");assert(e.id!==x.id&&!others.some(y=>y.id===e.id));
      assert.equal(e.muscle,x.muscle);assert(e.sets>=x.sets&&e.sets<=5);
      assert(def.m===x.muscle||accent&&x.muscle==="glutes"&&def.sec.includes("glutes"));
      assert(e.reps&&e.rir&&e.cue);
      for(const k of limits)if(LIMITS[k].reps?.[e.muscle])assert.equal(e.reps,LIMITS[k].reps[e.muscle]);
      alternatives++;
    }
  }
  profiles++;
}
console.log("Passed: "+profiles+" profile combinations, "+alternatives+" alternatives; restrictions, equipment, level, volume, goal, duplicates and mandatory exercise.");
