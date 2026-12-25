const assert = require('node:assert/strict');
const {generateProgram, EX, LIMITS, MUSCLES} = require('../src/engine.js');
const kb = EX.filter(e => e.eq.includes('kb'));
assert.equal(kb.length, 16);
assert.equal(new Set(kb.map(e => e.m)).size, MUSCLES.length);
const seen = new Set();
const allLimits = [[], ...Object.keys(LIMITS).map(l => [l]), Object.keys(LIMITS)];
let cases = 0;
for (const level of ['beg','int','adv']) for (const goal of ['hyp','str','hybrid','cut'])
for (const days of [2,3,4,5,6]) for (const minutes of [45,60,75,90]) for (const limits of allLimits) {
  const program = generateProgram({level, goal, days, minutes, equipment:['kb'], limits});
  const banned = new Set(limits.flatMap(l => LIMITS[l].ban));
  assert.equal(program.days.length, days);
  for (const exercise of program.days.flatMap(d => d.exercises)) {
    assert(exercise.eq.includes('kb'), exercise.id);
    assert(!banned.has(exercise.id), `${exercise.id}: ${limits}`);
    if (level === 'beg') assert.notEqual(exercise.id, 'kb_swing');
    seen.add(exercise.id);
  }
  cases++;
}
assert.equal(seen.size, kb.length);
const legacy = generateProgram({equipment:['bb','db','cable','machine','bw']});
assert(legacy.days.flatMap(d => d.exercises).every(e => !e.eq.includes('kb')));
console.log(`Passed: ${cases} kettlebell configurations, all ${kb.length} exercises, limitations, beginner filtering and legacy equipment.`);
