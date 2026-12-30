// Deterministic fallback for offline questions and older text-only proxies.
const GUIDE_ALIASES = {
  flat_bb_bench:["жим лежа","жим штанги лежа","жим лежа со штангой","жима лежа","жиме лежа"],
  close_grip_bench:["жим лежа узким хватом","жим штанги лежа узким хватом","жим узким хватом лежа","жим штанги узким хватом"],
  flat_db_press:["жим лежа с гантелями","жим гантелей лежа","жиме гантелей лежа"],
  inc_db_press:["жим гантелей на наклонной","наклонный жим гантелей","жим лежа на наклонной с гантелями","жим гантелей лежа на наклонной","жим на наклонной с гантелями"],
  ohp:["армейский жим","армейском жиме","армейского жима","жим стоя","жиме стоя","жима стоя","жим штанги стоя","жиме штанги стоя","жима штанги стоя","жим стоя со штангой","жим над головой","ohp"],
  db_shoulder_press:["жим гантелей сидя","жим сидя с гантелями"],
  back_squat:["присед","приседать","приседания","приседе","приседаниях","присед со штангой"],
  pullup:["подтягиваться","подтягиваниях","подтягивание","подтягивания"],
  dip:["отжиматься на брусьях","брусья","отжимания на брусьях"],
  lat_pulldown:["тягу верхнего блока","верхнюю тягу","вертикальная тяга"],
  barbell_row:["тягу штанги в наклоне"], seated_row:["тягу горизонтального блока","тяга нижнего блока"],
  leg_press:["жиме ногами"], rdl:["румынскую тягу","румынка","румынской тяге","рдл"],
  kb_rdl:["румынскую тягу с гирей"], kb_swing:["мах гирей","махи гирей","свинг с гирей"],
  kb_reverse_lunge:["выпад назад с гирей"],kb_goblet_squat:["гоблет присед","кубковый присед","присед с гирей","приседания с гирей"],
  plank:["планку","планке","стоять в планке"],skullcrusher:["французском жиме"],
  db_lat_raise:["разведения гантелей в стороны"], facepull:["фейс пул","тягу к лицу"],
  leg_extension:["разгибания ног"], bulgarian_split:["болгарский сплит присед"],
  pecdeck:["бабочку","пек дек"],hack_squat:["гакк приседания","присед в гакке","приседания в гакке","присед в гакк тренажере"]
};
function guideText(s){
  return String(s||"").toLowerCase().replace(/ё/g,"е").replace(/[^а-яa-z0-9]+/g," ").trim();
}
function guideMentions(s){
  const text=" "+guideText(s)+" ", found=[];
  for(const id of Object.keys(GUIDE_NAMES)){
    for(const name of [GUIDE_NAMES[id]].concat(GUIDE_ALIASES[id]||[])){
      const term=guideText(name), i=text.indexOf(" "+term+" ");
      if(i>=0)found.push({id,i,end:i+term.length});
    }
  }
  // Prefer the longest phrase, e.g. «присед с гирей» over «присед».
  const matches=found.filter(a=>!found.some(b=>b.i<=a.i && b.end>=a.end && b.end-b.i>a.end-a.i));
  return [...new Set(matches.sort((a,b)=>a.i-b.i).map(m=>m.id))];
}
const GUIDE_PARTS={elbow:/локт|локот/,wrist:/кист|запяст|хват/,knee:/колен/,shoulder:/плеч/,pelvis:/таз|бедр/,chest:/корпус|спин|поясниц/,sole:/стоп|пятк/};
function guideChoice(question,context,answer,remote){
  const q=guideText(question);
  const none={ids:[],focus:null};
  if(!q || /болит|болят|боли|боль|травм|онемен|заболел|калори|питани|белк|поесть|съесть|диет|протеин|кбжу|сколько подход|сколько повтор|сколько раз|отдых|какой вес|без видео|без анимац/.test(q))return none;
  const valid=id=>typeof id==="string" && Object.hasOwn(GUIDE_NAMES,id);
  if(/уточни|какой (именно )?вариант ты|какое упражнение ты/.test(guideText(answer)))return none;
  const named=guideMentions(q);
  // «Узким хватом» identifies a bench variant, not a request about wrists.
  const bodyQuestion=q.replace(/узким хватом/g,"");
  const focus=Object.keys(GUIDE_PARTS).find(part=>GUIDE_PARTS[part].test(bodyQuestion));
  const suggested=(Array.isArray(remote)?remote:[]).filter(g=>g && valid(g.id));
  const replace=/замен|вместо|альтернатив/.test(q);
  if(replace){
    const original=named[0]||context;
    const ids=suggested.map(g=>g.id).concat(guideMentions(answer)).filter(i=>i!==original);
    return {ids:[...new Set(ids)].slice(0,3),focus:null,alternatives:true};
  }
  if(named.length>1)return none;
  const explicit=/покаж|показыв|видео|видос|анимац|техник|демонстр|как (дела|сдела|выполн|правильн|жать|присед|подтя|отжим|держат|встат|нужно дел|мне дел|его дел|ее дел|их дел)|куда (девать|вести|направ)/.test(q);
  if(!explicit && !focus && !suggested.length)return none;
  if(!explicit && /подход|повтор|нагрузк|вес|сколько|растут|накача|мышц/.test(q))return none;
  const picked=suggested[0];
  const specific=/жим|присед|тяг[ауи]|выпад|сгибан|разгибан|махи|отжиман|планк|пресс|штанг|гантел|гири|гирей|становую/.test(q);
  if(/присед/.test(q) && /на ящик/.test(q))return none;
  // A partial family name may match the basic exercise before the specific
  // variant. Do not let a remote ID override an explicit unrelated exercise.
  const variants={
    flat_bb_bench:["close_grip_bench","flat_db_press","inc_db_press","kb_floor_press"],
    flat_db_press:["inc_db_press"], back_squat:["hack_squat","kb_goblet_squat"]
  };
  const local=named[0];
  const weak=local && !(" "+q+" ").includes(" "+guideText(GUIDE_NAMES[local])+" ");
  const refine=weak && picked && variants[local]?.includes(picked.id);
  const id=refine ? picked.id : local || (picked && picked.id) || (!specific && valid(context) && context);
  if(!id)return none;
  const part=picked && picked.id===id && Object.hasOwn(GUIDE_PARTS,picked.focus) ? picked.focus : null;
  return {ids:[id],focus:focus||part||(id==="close_grip_bench" ? "elbow" : null)};
}
