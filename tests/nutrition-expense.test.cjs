const assert = require("node:assert/strict");
const {generateNutrition, FOODS, RESTRICTIONS, allowedFoods} = require("../src/nutrition.js");
const base = {sex:"m",age:30,height:180,weight:80,activity:"light",goal:"maintain",meals:4,trainingDays:4,trainingMinutes:75};
const nut = options => generateNutrition({...base,...options});
const allItems = n => (n.day.meals||[]).flatMap(m=>m.items);
function verifyEnergy(e){
  assert(e && !e.isMinor);
  assert(Object.values(e.components).every(x=>Number.isSafeInteger(x)&&x>=0));
  assert.equal(e.tdee,Object.values(e.components).reduce((a,b)=>a+b,0));
  assert.equal(e.bmr,e.components.bmr);
  assert(Math.abs(e.components.tef/e.tdee-0.1)<0.002);
  assert(e.target>=1200&&Number.isFinite(e.target));
  assert.equal(e.deficit,e.tdee-e.target);
}
const e=nut({dailySteps:10000}).energy;
assert.deepEqual(e.components,{bmr:1780,eat:143,neat:409,tef:259});
assert.equal(e.tdee,2591);
assert.equal(e.target,e.tdee);
assert.equal(e.neatSource,"steps");
assert.equal(e.dailySteps,10000);
assert.equal(e.stepsKcal,267);
assert.equal(e.otherNeatKcal,142);
assert.equal(nut({dailySteps:10000,activity:"high"}).energy.tdee,e.tdee);
assert(nut({dailySteps:10000}).energy.neatSource==="steps");
assert.equal(nut({dailySteps:0}).energy.dailySteps,0);
assert.equal(nut({dailySteps:null}).energy.neatSource,"activity");
assert.equal(nut({dailySteps:""}).energy.neatSource,"activity");
assert.equal(nut({trainingDays:0}).energy.components.eat,0);
assert.equal(nut({trainingMinutes:0}).energy.components.eat,0);
assert.equal(nut({trainingMinutes:null}).energy.trainingMinutes,60);
assert(nut({trainingMinutes:90}).energy.tdee>nut({trainingMinutes:30}).energy.tdee);
assert(nut({trainingDays:6}).energy.tdee>nut({trainingDays:2}).energy.tdee);
assert(nut({dailySteps:12000}).energy.tdee>nut({dailySteps:1000}).energy.tdee);
assert(nut({activity:"high"}).energy.components.neat>nut({activity:"sed"}).energy.components.neat);
assert.equal(nut({goal:"bulk"}).energy.target,Math.round(nut({goal:"bulk"}).energy.tdee*1.10));
assert.equal(nut({goal:"cut"}).energy.target,Math.round(nut({goal:"cut"}).energy.tdee*.80));
assert.equal(nut({age:16,goal:"cut"}).energy.target,null);
assert.equal(nut({age:16}).energy.components,null);
assert.equal(nut({age:16}).macros,null);
assert(nut({age:16}).day.error);
assert.equal(nut({weight:45,height:180,goal:"cut"}).energy.label,"Поддержание");
assert(nut({weight:45,height:180,goal:"cut"}).energy.deficit<=0);

const blocked = {
  milk_allergy:["milk","whey","hard_cheese","butter","kefir"],
  lactose:["milk","whey","cottage_cheese","greek_yogurt","kefir"],
  celiac:["pasta","bread_whole","oats"],
  gluten:["pasta","bread_whole"],
  wheat:["pasta","bread_whole","bread_gf","oats"],
  egg:["eggs","egg_whites"],
  peanut:["peanut_butter"],
  treenut:["almonds","walnuts"],
  soy:["soy_protein","tofu"],
  fish:["cod","salmon","mackerel","tuna_can"],
  shellfish:["shrimp"],
  crustaceans:["shrimp"],
  sesame:["bread_whole","bread_gf"],
  celery:["mixed_veg"],
  mustard:["mixed_veg"],
  sulfites:["shrimp"],
  lupin:["bread_whole","bread_gf"],
  legumes:["lentils","chickpeas","beans_red","tofu","pea_protein","soy_protein","peanut_butter"],
  sunflower:["seeds_sunflower"],
  poultry:["chicken_breast","turkey_fillet"],
  no_supplements:["whey","soy_protein","pea_protein"],
  no_honey:["honey"],
  halal:["pork_lean"],
  no_beef:["beef_mince_5"],
  vegetarian:["chicken_breast","turkey_fillet","pork_lean","beef_mince_5","cod","salmon","tuna_can","shrimp"],
  vegan:["chicken_breast","turkey_fillet","pork_lean","beef_mince_5","eggs","egg_whites","milk","whey","hard_cheese","butter","cod","salmon","tuna_can","shrimp","honey"],
  pescatarian:["chicken_breast","turkey_fillet","pork_lean","beef_mince_5"],
  fodmap:["lentils","chickpeas","beans_red","honey","apple","pasta","bread_whole","mixed_veg","milk"]
};
for(const [key, ids] of Object.entries(blocked)){
  assert(Object.hasOwn(RESTRICTIONS,key),key);
  const available=allowedFoods([key]).foods.map(f=>f.id);
  for(const id of ids)assert(!available.includes(id),key+" "+id);
  for(let dayIndex=0;dayIndex<10;dayIndex++){
    const n=nut({restrictions:[key],dayIndex});
    for(const it of allItems(n))assert(!ids.includes(it.id),key+" "+it.id);
  }
}
// Independent fish and shellfish choices must remain stable for legacy profiles.
let fishMenus=0;
for(let dayIndex=0;dayIndex<120;dayIndex++){
  for(const restrictions of [["shellfish"],["fish"],["shellfish","fish"]]){
    const items=allItems(nut({restrictions,dayIndex}));
    if(restrictions.includes("fish")) assert(!items.some(it=>blocked.fish.includes(it.id)));
    if(restrictions.includes("shellfish")) assert(!items.some(it=>it.id==="shrimp"));
    if(restrictions.length===1&&restrictions[0]==="shellfish"&&items.some(it=>blocked.fish.includes(it.id)))fishMenus++;
  }
}
assert(fishMenus>0,"Shellfish is not the fish exclusion");
assert(allowedFoods(["molluscs"]).foods.some(f=>f.id==="shrimp"));
assert(allowedFoods(["lactose"]).foods.some(f=>f.id==="hard_cheese"));
assert(allowedFoods(["vegetarian","pescatarian"]).foods.every(f=>!blocked.vegetarian.includes(f.id)));
assert(allowedFoods(["pescatarian"]).foods.some(f=>f.id==="shrimp"));
assert(allowedFoods(["lupin"]).notes.some(t=>t.includes("состав")));
assert(allowedFoods(["milk_allergy"]).notes.some(t=>t.includes("следы")));
assert(!allowedFoods(["no:chicken_breast"]).foods.some(f=>f.id==="chicken_breast"));
assert.equal(allowedFoods(["__proto__"]).foods.length,FOODS.length);
assert(nut({restrictions:["vegan","legumes","no_supplements"]}).day.error);
assert(nut({restrictions:FOODS.map(f=>"no:"+f.id)}).day.error);

let cases=0;
for(const sex of ["m","f"])for(const age of [18,30,80])for(const weight of [35,80,200])for(const height of [130,180,220])
for(const goal of ["cut","bulk","maintain","recomp"])for(const dailySteps of [null,0,10000,50000])for(const activity of ["sed","light","mod","high"]){
  const n=nut({sex,age,weight,height,goal,dailySteps,activity});
  verifyEnergy(n.energy);
  assert(Object.values(n.macros).every(v=>Number.isFinite(v)&&v>=0));
  for(const it of allItems(n))assert(Number.isFinite(it.grams)&&it.grams>0);
  cases++;
}
console.log("Passed "+cases+" adult energy combinations, exact TDEE components, goal bounds, under-18 guard, individual and grouped exclusion safety.");
