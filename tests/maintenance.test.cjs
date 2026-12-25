const assert = require('node:assert/strict');
const {generateProgram, LIMITS, MUSCLES} = require('../src/engine.js');
const {generateNutrition} = require('../src/nutrition.js');
const all = ['bb','db','cable','machine','bw','kb'];
const limits = [[], ...Object.keys(LIMITS).map(l => [l]), Object.keys(LIMITS)];
let cases = 0;
for (const level of ['beg','int','adv']) for (const days of [2,3,4,5,6])
for (const minutes of [45,60,75,90]) for (const equipment of [all,['kb'],['bb','db'],['bw']]) for (const limited of limits) {
  const p = generateProgram({goal:'maintain', level,days,minutes,equipment,limits:limited});
  const cap = Math.floor(({45:14,60:18,75:22,90:26})[minutes]*0.75);
  assert.equal(p.meta.goal,'maintain');
  assert.equal(p.days.length,days);
  const banned = new Set(limited.flatMap(l=>LIMITS[l].ban));
  for (const day of p.days) {
    assert(day.exercises.reduce((a,e)=>a+e.sets,0)<=cap,JSON.stringify({level,days,minutes,equipment,limited}));
    for (const e of day.exercises) {
      assert(e.sets>=1 && e.sets<=5);
      assert(e.eq.some(x=>equipment.includes(x)));
      assert(!banned.has(e.id));
      assert(['2–3','3+'].includes(e.rir));
      if(level==='beg') assert.notEqual(e.id,'kb_swing');
    }
  }
  assert(p.progression.includes('не нужно'));
  assert(p.notes.every(t=>!t.includes('меньше 9 подходов')));
  cases++;
}
const opts={level:'int',days:2,minutes:45,equipment:all};
const maintenance=generateProgram({...opts,goal:'maintain'}), growth=generateProgram({...opts,goal:'hyp'});
const volume=p=>Object.values(p.weeklyVolume).reduce((a,b)=>a+b,0);
assert(volume(maintenance)<volume(growth));
for(const m of ['chest','lats','quads']) assert(maintenance.weeklyVolume[m]>=4);
for(const m of ['hams','glutes','calves','core']) assert(maintenance.weeklyVolume[m]>0);
const upper=generateProgram({...opts,goal:'maintain',legs:false});
for(const m of ['quads','hams','glutes','calves']) assert.equal(upper.weeklyVolume[m],0);
const nutrition=generateNutrition({sex:'m',age:30,height:180,weight:80,goal:'maintain',trainingDays:2});
assert.equal(nutrition.energy.target,nutrition.energy.tdee);assert.equal(nutrition.energy.label,'Поддержание');
console.log(`Passed: ${cases} maintenance configurations, session caps, limitations, meal target and balanced example.`);
