const assert = require("node:assert/strict");
const {generateProgram, LIMITS}=require("../src/engine.js");
const all=["bb","db","machine","bw","kb","cable"];
let count=0, adapted=0;
for(const goal of ["hyp","str","hybrid","cut","maintain"])
for(const level of ["beg","int","adv"])
for(const days of [2,3,4,5,6])
for(const equipment of [...all.map(k=>[k]),all])
for(const limits of [[],...Object.keys(LIMITS).map(k=>[k])])
for(const minutes of [20,30,45,75,180]){
  const p={goal,level,days,equipment,limits,minutes}, program=generateProgram(p);
  assert.equal(program.days.length,days);
  let cap=minutes<=90 ? Math.max(6,Math.floor(14+(minutes-45)*4/15)) : Math.min(34,26+Math.floor((minutes-90)/7.5));
  if(goal==="maintain")cap=Math.floor(cap*.75);
  const banned=new Set(limits.flatMap(k=>LIMITS[k].ban));
  for(const {exercises} of program.days){
    assert(exercises.length, JSON.stringify(p));
    assert(exercises.reduce((a,e)=>a+e.sets,0)<=cap);
    assert.equal(new Set(exercises.map(x=>x.id)).size,exercises.length);
    assert(exercises.every(e=>e.eq.some(k=>equipment.includes(k))&&!banned.has(e.id)));
  }
  count++;
  if(program.meta.adapted)adapted++;
}
assert(generateProgram({days:4,minutes:60,equipment:["bw"]}).meta.adapted);
console.log("Passed:",count,"profiles,",adapted,"adapted, no empty days or cap, duplicate, equipment or exclusion errors.");
