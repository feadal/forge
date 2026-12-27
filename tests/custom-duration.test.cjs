const assert=require("node:assert/strict");
const {generateProgram}=require("../src/engine.js");
for(const goal of ["hyp","str","hybrid","cut","maintain"]){
 for(const days of [2,3,4,5,6]){
  for(const minutes of [20,25,30,37,44,45,59,60,74,75,89,90,105,135,180]){
   const p=generateProgram({level:"int",days,minutes,goal,equipment:["bb","db","cable","machine","bw","kb"]});
   const cap=minutes<=90 ? Math.max(6,Math.floor(14+(minutes-45)*4/15)) : Math.min(34,26+Math.floor((minutes-90)/7.5));
   const targetCap=goal==="maintain"?Math.floor(cap*.75):cap;
   assert.equal(p.meta.minutes,minutes);
   for(const d of p.days){
    assert(d.exercises.length,JSON.stringify({goal,days,minutes}));
    assert(d.exercises.reduce((a,x)=>a+x.sets,0)<=targetCap,JSON.stringify({goal,days,minutes,targetCap}));
   }
  }
 }
}
assert.equal(generateProgram({minutes:1}).meta.minutes,20);
assert.equal(generateProgram({minutes:10000}).meta.minutes,180);
console.log("Passed: 375 custom duration configurations, exact session caps and duration bounds.");
