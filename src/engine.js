"use strict";

const MUSCLES = ["chest","lats","upback","sdelt","rdelt","biceps","triceps","quads","hams","glutes","calves","traps","core"];

const MUSCLE_RU = {
  chest:"Грудь", lats:"Широчайшие", upback:"Верх спины", sdelt:"Средние дельты",
  rdelt:"Задние дельты", biceps:"Бицепс", triceps:"Трицепс", quads:"Квадрицепс",
  hams:"Бицепс бедра", glutes:"Ягодицы", calves:"Икры", traps:"Трапеции", core:"Пресс"
};

const BASE_VOL = {
  chest:14, lats:14, upback:10, sdelt:14, rdelt:8, biceps:10, triceps:10,
  quads:14, hams:10, glutes:10, calves:10, traps:6, core:8
};

const GROUP = {
  push: ["chest","sdelt","triceps"],
  pull: ["lats","upback","rdelt","biceps","traps"],
  legs: ["quads","hams","glutes","calves"],
  core: ["core"]
};
const UPPER = [].concat(GROUP.push, GROUP.pull);
const ALL = [].concat(UPPER, GROUP.legs, GROUP.core);

const EX = [
  {id:"inc_db_press", n:"Жим гантелей на наклонной 30°", m:"chest", sec:["fdelt","triceps"], eq:["db"], t:"comp", pat:"hpress", stretch:true, cue:"Локти ~45°, растяжение внизу"},
  {id:"flat_bb_bench", n:"Жим штанги лёжа", m:"chest", sec:["fdelt","triceps"], eq:["bb"], t:"comp", pat:"hpress", cue:"Лопатки сведены, ноги в пол"},
  {id:"flat_db_press", n:"Жим гантелей лёжа", m:"chest", sec:["fdelt","triceps"], eq:["db"], t:"comp", pat:"hpress", stretch:true, cue:"Глубокое растяжение"},
  {id:"dip", n:"Отжимания на брусьях", m:"chest", sec:["triceps"], eq:["bw"], t:"comp", pat:"dip", stretch:true, cue:"Наклон корпуса вперёд на грудь"},
  {id:"cable_fly", n:"Сведения в кроссовере снизу-вверх", m:"chest", eq:["cable"], t:"iso", pat:"fly", stretch:true, cue:"К верху груди, сжатие 1 сек"},
  {id:"pecdeck", n:"Бабочка (пек-дек)", m:"chest", eq:["machine"], t:"iso", pat:"fly", cue:"Полное сведение"},

  {id:"pullup", n:"Подтягивания", m:"lats", sec:["biceps","upback"], eq:["bw"], t:"comp", pat:"vpull", stretch:true, cue:"Полная амплитуда, свод лопаток"},
  {id:"lat_pulldown", n:"Тяга верхнего блока", m:"lats", sec:["biceps"], eq:["cable"], t:"comp", pat:"vpull", stretch:true, cue:"Тяни локтями вниз"},
  {id:"pullover", n:"Пуловер на блоке", m:"lats", eq:["cable"], t:"iso", pat:"pullover", stretch:true, cue:"Растяжение широчайших вверху"},

  {id:"barbell_row", n:"Тяга штанги в наклоне", m:"upback", sec:["lats","biceps"], eq:["bb"], t:"comp", pat:"hpull", cue:"Спина ровная, тяни к поясу"},
  {id:"chest_row", n:"Тяга гантели в упоре (грудь в лавку)", m:"upback", sec:["lats"], eq:["db"], t:"comp", pat:"hpull", cue:"Корпус зафиксирован"},
  {id:"seated_row", n:"Горизонтальная тяга блока", m:"upback", sec:["lats","biceps"], eq:["cable"], t:"comp", pat:"hpull", cue:"Сводим лопатки"},

  {id:"facepull", n:"Тяга к лицу (face pull)", m:"rdelt", sec:["upback","traps"], eq:["cable"], t:"iso", pat:"rear", cue:"Разворот кистей наружу"},
  {id:"reverse_pecdeck", n:"Обратная бабочка", m:"rdelt", eq:["machine"], t:"iso", pat:"rear", cue:"Ведём локтями"},
  {id:"cable_rear_fly", n:"Разведение на задние дельты в кроссовере", m:"rdelt", eq:["cable"], t:"iso", pat:"rear", cue:"Без раскачки"},

  {id:"db_lat_raise", n:"Махи гантелями в стороны", m:"sdelt", eq:["db"], t:"iso", pat:"lateral", cue:"Мизинец чуть выше, контроль вниз"},
  {id:"cable_lat_raise", n:"Махи в стороны на блоке", m:"sdelt", eq:["cable"], t:"iso", pat:"lateral", stretch:true, cue:"Постоянное натяжение"},

  {id:"ohp", n:"Жим штанги стоя", m:"sdelt", sec:["triceps"], eq:["bb"], t:"comp", pat:"vpress", cue:"Кор в напряжении, без прогиба"},
  {id:"db_shoulder_press", n:"Жим гантелей сидя", m:"sdelt", sec:["triceps"], eq:["db"], t:"comp", pat:"vpress", cue:"Не заваливай локти назад"},

  {id:"incline_db_curl", n:"Сгибания на бицепс на наклонной", m:"biceps", eq:["db"], t:"iso", pat:"curl", stretch:true, cue:"Растяжка в нижней точке"},
  {id:"preacher_curl", n:"Сгибания на скамье Скотта", m:"biceps", eq:["machine","db"], t:"iso", pat:"curl_short", cue:"Не срывай с нижней точки"},
  {id:"cable_curl", n:"Сгибания на блоке", m:"biceps", eq:["cable"], t:"iso", pat:"curl_short", cue:"Постоянное натяжение"},
  {id:"bb_curl", n:"Подъём штанги на бицепс", m:"biceps", eq:["bb"], t:"iso", pat:"curl", cue:"Без читинга корпусом"},

  {id:"overhead_ext", n:"Разгибание на трицепс из-за головы", m:"triceps", eq:["cable","db"], t:"iso", pat:"tri_stretch", stretch:true, cue:"Полное растяжение, локти у головы"},
  {id:"pushdown", n:"Разгибание на трицепс вниз (канат)", m:"triceps", eq:["cable"], t:"iso", pat:"tri_short", cue:"Локти на месте, разводи внизу"},
  {id:"skullcrusher", n:"Французский жим", m:"triceps", eq:["bb","db"], t:"iso", pat:"tri_stretch", cue:"Опускай ко лбу/за голову"},
  {id:"close_grip_bench", n:"Жим узким хватом", m:"triceps", sec:["chest"], eq:["bb"], t:"comp", pat:"hpress", cue:"Локти вдоль корпуса"},

  {id:"back_squat", n:"Присед со штангой", m:"quads", sec:["glutes","hams"], eq:["bb"], t:"comp", pat:"squat", stretch:true, cue:"Глубина ниже параллели, спина ровная"},
  {id:"leg_press", n:"Жим ногами", m:"quads", sec:["glutes"], eq:["machine"], t:"comp", pat:"squat", cue:"Не отрывай таз внизу"},
  {id:"hack_squat", n:"Гакк-присед", m:"quads", sec:["glutes"], eq:["machine"], t:"comp", pat:"squat", stretch:true, cue:"Колени по носкам"},
  {id:"bulgarian_split", n:"Болгарские выпады", m:"quads", sec:["glutes"], eq:["db"], t:"comp", pat:"lunge", stretch:true, cue:"Вес на переднюю ногу"},
  {id:"leg_extension", n:"Разгибание ног", m:"quads", eq:["machine"], t:"iso", pat:"knee_ext", cue:"Пауза в верхней точке"},

  {id:"rdl", n:"Румынская тяга", m:"hams", sec:["glutes"], eq:["bb"], t:"comp", pat:"hinge", stretch:true, cue:"Таз назад, спина ровная"},
  {id:"leg_curl", n:"Сгибание ног лёжа", m:"hams", eq:["machine"], t:"iso", pat:"knee_flex", cue:"Контроль на негативе"},
  {id:"seated_leg_curl", n:"Сгибание ног сидя", m:"hams", eq:["machine"], t:"iso", pat:"knee_flex", stretch:true, cue:"Растяжение в верхней точке"},

  {id:"hip_thrust", n:"Ягодичный мост со штангой", m:"glutes", sec:["hams"], eq:["bb"], t:"comp", pat:"hinge", cue:"Сжатие ягодиц вверху"},

  {id:"standing_calf", n:"Подъёмы на носки стоя", m:"calves", eq:["machine"], t:"iso", pat:"calf", stretch:true, cue:"Полное растяжение внизу"},
  {id:"seated_calf", n:"Подъёмы на носки сидя", m:"calves", eq:["machine"], t:"iso", pat:"calf_bent", cue:"Пауза внизу и вверху"},

  {id:"shrug", n:"Шраги с гантелями", m:"traps", eq:["db"], t:"iso", pat:"shrug", cue:"Плечи строго вверх"},

  {id:"hanging_leg_raise", n:"Подъём ног в висе", m:"core", eq:["bw"], t:"iso", pat:"core_flex", cue:"Без раскачки, скручивай таз"},
  {id:"cable_crunch", n:"Скручивания на блоке", m:"core", eq:["cable"], t:"iso", pat:"core_flex", cue:"Скругляй спину"},
  {id:"plank", n:"Планка", m:"core", eq:["bw"], t:"iso", pat:"core_brace", cue:"Таз не проваливай"},

  // One kettlebell is enough; unilateral exercises count reps on each side.
  {id:"kb_floor_press", n:"Жим гири лёжа на полу", m:"chest", sec:["fdelt","triceps"], eq:["kb"], t:"comp", pat:"hpress", cue:"Поочерёдно каждой рукой; запястье ровное, локоть контролируемо на пол"},
  {id:"kb_row", n:"Тяга гири одной рукой", m:"lats", sec:["biceps","upback"], eq:["kb"], t:"comp", pat:"hpull", cue:"Свободная рука на бедре или опоре; тяни локоть к тазу, обе стороны"},
  {id:"kb_pullover", n:"Пуловер с гирей лёжа на полу", m:"lats", eq:["kb"], t:"iso", pat:"pullover", cue:"Держи рукоять двумя руками, не прогибай поясницу"},
  {id:"kb_wide_row", n:"Тяга гири в упоре к рёбрам", m:"upback", sec:["rdelt","biceps"], eq:["kb"], t:"comp", pat:"hpull_wide", cue:"Свободная рука в упоре, локоть чуть в сторону, обе стороны"},
  {id:"kb_rear_row", n:"Тяга гири на заднюю дельту", m:"rdelt", sec:["upback"], eq:["kb"], t:"iso", pat:"rear", cue:"Лёгкая гиря, свободная рука в упоре; веди локтем в сторону, обе стороны"},
  {id:"kb_press", n:"Жим гири стоя одной рукой", m:"sdelt", sec:["triceps"], eq:["kb"], t:"comp", pat:"vpress", cue:"Нейтральное запястье, рёбра вниз; не помогай ногами, обе стороны"},
  {id:"kb_curl", n:"Сгибание руки с гирей", m:"biceps", eq:["kb"], t:"iso", pat:"curl", cue:"Локоть у корпуса, без раскачки; повторы на каждую руку"},
  {id:"kb_overhead_ext", n:"Разгибание рук с гирей из-за головы", m:"triceps", eq:["kb"], t:"iso", pat:"tri_stretch", stretch:true, cue:"Держи гирю двумя руками, локти не разводи"},
  {id:"kb_goblet_squat", n:"Гоблет-присед с гирей", m:"quads", sec:["glutes"], eq:["kb"], t:"comp", pat:"squat", stretch:true, cue:"Гиря у груди, колени по носкам, глубина без боли"},
  {id:"kb_reverse_lunge", n:"Выпады назад с гирей", m:"quads", sec:["glutes"], eq:["kb"], t:"comp", pat:"lunge", stretch:true, cue:"Гиря у груди; шаг назад без рывка, повторы на каждую ногу"},
  {id:"kb_rdl", n:"Румынская тяга с гирей", m:"hams", sec:["glutes"], eq:["kb"], t:"comp", pat:"hinge", stretch:true, cue:"Держи гирю двумя руками, таз назад, спина нейтральная"},
  {id:"kb_bridge", n:"Ягодичный мост с гирей", m:"glutes", sec:["hams"], eq:["kb"], t:"comp", pat:"hinge", cue:"Удерживай гирю на тазу руками, не прогибай поясницу"},
  {id:"kb_swing", n:"Махи гирей двумя руками", m:"glutes", sec:["hams","core"], eq:["kb"], t:"comp", pat:"swing", skilled:true, cue:"Только при освоенной технике; движение тазом, до уровня груди, без отказа"},
  {id:"kb_calf_raise", n:"Подъём на носки с гирей", m:"calves", eq:["kb"], t:"iso", pat:"calf", stretch:true, cue:"Свободная рука в опоре; плавно вверх и вниз, обе стороны"},
  {id:"kb_shrug", n:"Шраги с гирей", m:"traps", eq:["kb"], t:"iso", pat:"shrug", cue:"Плечо вверх без вращения; обе стороны"},
  {id:"kb_suitcase_march", n:"Марш на месте с гирей в одной руке", m:"core", eq:["kb"], t:"iso", pat:"core_brace", cue:"Не наклоняй корпус; поднимай колени по очереди, смени руку и повтори"}
];

const LIMITS = {
  low_back: {
    ru:"Поясница",
    ban:["barbell_row","rdl","back_squat","kb_rdl","kb_swing","kb_goblet_squat","kb_reverse_lunge","kb_suitcase_march"],
    note:"Тяги — только с упором грудью в лавку (убирает нагрузку с разгибателей). Присед заменён на жим ногами/гакк. Нагрузка лечит спину — но наращивай её постепенно."
  },
  knee: {
    ru:"Колени",
    ban:["bulgarian_split","hack_squat","kb_reverse_lunge"],
    edit:{back_squat:{name:"Присед со штангой на ящик", cue:"Ящик на 10–15° выше угла, где начинается боль"},
          leg_extension:{cue:"Лёгкий вес, неполная амплитуда"},
          kb_goblet_squat:{cue:"Лёгкая гиря у груди, глубина только в безболезненной амплитуде"}},
    note:"Ограничь глубину приседа на 10–15° выше угла, где начинается боль (ставь ящик). Разгибания ног — лёгкие и в частичной амплитуде. Глубину возвращай по неделям."
  },
  shoulder: {
    ru:"Плечи",
    ban:["ohp","dip","kb_press","kb_pullover","kb_overhead_ext","kb_rear_row","kb_wide_row","kb_swing"],
    must:"facepull",
    note:"Никаких жимов и тяг из-за головы. Гантели вместо штанги — сустав сам выбирает траекторию. Face pull 2×/нед обязательно. Если жим болит — сузь амплитуду."
  },
  elbow: {
    ru:"Локти",
    ban:["skullcrusher","bb_curl","pullup","barbell_row","kb_overhead_ext","kb_swing"],
    reps:{biceps:"12–20", triceps:"12–20"},
    note:"Бицепс и трицепс: вес −40–50%, повторы 12–20, негатив 3–4 сек. Лямки на всех тягах. Прямой гриф заменён на гантели/канат. Восстановление занимает 6–12 недель — это нормально."
  },
  wrist: {
    ru:"Запястья",
    ban:["bb_curl","dip","kb_press","kb_floor_press","kb_overhead_ext","kb_swing"],
    note:"Кистевые бинты на жимах, лямки на тягах. Нейтральный хват (гантели, канат) вместо прямого грифа. Добавь лёгкие сгибания/разгибания запястий 2×/нед."
  },
  hernia: {
    ru:"Грыжа в прошлом",
    ban:["rdl","back_squat","hanging_leg_raise","cable_crunch","ohp","kb_rdl","kb_swing","kb_goblet_squat","kb_reverse_lunge","kb_press","kb_suitcase_march"],
    note:"Без максимальных усилий и натуживания: выдох на усилии, воздух не задерживать. Пресс — только антидвижение (планка), без скручиваний и подъёмов ног в висе."
  },
  hip: {
    ru:"Тазобедренный сустав",
    ban:["back_squat","bulgarian_split","hanging_leg_raise","kb_reverse_lunge","kb_swing","kb_rdl","kb_suitcase_march"],
    note:"Ограничь глубину до угла без боли. Стойка шире, носки развернуть на 10–20°, пятки чуть выше (блины/штангетки). Глубину возвращай 8–12 недель."
  }
};

function round(x){ return Math.round(x); }
function clamp(x,a,b){ return Math.max(a, Math.min(b,x)); }

const LEGS_ALL = ["quads","hams","glutes","calves"];
const BACK_ALL = ["lats","upback","traps"];

const BRO_ANT = {
  3: [["Грудь + бицепс",["chest","biceps"]],
      ["Спина + трицепс",BACK_ALL.concat("triceps")],
      ["Ноги + плечи",LEGS_ALL.concat(["sdelt","rdelt","core"])]],
  4: [["Грудь + бицепс",["chest","biceps"]],
      ["Спина + трицепс",BACK_ALL.concat("triceps")],
      ["Ноги",LEGS_ALL.concat("core")],
      ["Плечи + пресс",["sdelt","rdelt","core"]]],
  5: [["Грудь + бицепс",["chest","biceps"]],
      ["Спина + трицепс",BACK_ALL.concat("triceps")],
      ["Ноги",LEGS_ALL],
      ["Плечи + пресс",["sdelt","rdelt","core"]],
      ["Руки",["biceps","triceps"]]],
  6: [["Грудь + бицепс",["chest","biceps"]],
      ["Спина + трицепс",BACK_ALL.concat("triceps")],
      ["Ноги",LEGS_ALL],
      ["Плечи + пресс",["sdelt","rdelt","core"]],
      ["Руки",["biceps","triceps"]],
      ["Грудь + спина",["chest"].concat(BACK_ALL)]]
};
const BRO_ANT_UPPER = {
  3: [["Грудь + бицепс",["chest","biceps"]],
      ["Спина + трицепс",BACK_ALL.concat("triceps")],
      ["Плечи + пресс",["sdelt","rdelt","core"]]],
  4: [["Грудь + бицепс",["chest","biceps"]],
      ["Спина + трицепс",BACK_ALL.concat("triceps")],
      ["Плечи + пресс",["sdelt","rdelt","core"]],
      ["Руки",["biceps","triceps"]]],
  5: [["Грудь + бицепс",["chest","biceps"]],
      ["Спина + трицепс",BACK_ALL.concat("triceps")],
      ["Плечи + пресс",["sdelt","rdelt","core"]],
      ["Руки",["biceps","triceps"]],
      ["Грудь + спина",["chest"].concat(BACK_ALL)]]
};

const BRO_SYN = {
  3: [["Грудь + трицепс",["chest","triceps"]],
      ["Спина + бицепс",BACK_ALL.concat("biceps")],
      ["Ноги + плечи",LEGS_ALL.concat(["sdelt","rdelt","core"])]],
  4: [["Грудь + трицепс",["chest","triceps"]],
      ["Спина + бицепс",BACK_ALL.concat("biceps")],
      ["Ноги",LEGS_ALL.concat("core")],
      ["Плечи + пресс",["sdelt","rdelt","core"]]],
  5: [["Грудь + трицепс",["chest","triceps"]],
      ["Спина + бицепс",BACK_ALL.concat("biceps")],
      ["Ноги",LEGS_ALL],
      ["Плечи + пресс",["sdelt","rdelt","core"]],
      ["Руки",["biceps","triceps"]]],
  6: [["Грудь + трицепс",["chest","triceps"]],
      ["Спина + бицепс",BACK_ALL.concat("biceps")],
      ["Ноги",LEGS_ALL],
      ["Плечи + пресс",["sdelt","rdelt","core"]],
      ["Руки",["biceps","triceps"]],
      ["Грудь + спина",["chest"].concat(BACK_ALL)]]
};
const BRO_SYN_UPPER = {
  3: [["Грудь + трицепс",["chest","triceps"]],
      ["Спина + бицепс",BACK_ALL.concat("biceps")],
      ["Плечи + пресс",["sdelt","rdelt","core"]]],
  4: [["Грудь + трицепс",["chest","triceps"]],
      ["Спина + бицепс",BACK_ALL.concat("biceps")],
      ["Плечи + пресс",["sdelt","rdelt","core"]],
      ["Руки",["biceps","triceps"]]],
  5: [["Грудь + трицепс",["chest","triceps"]],
      ["Спина + бицепс",BACK_ALL.concat("biceps")],
      ["Плечи + пресс",["sdelt","rdelt","core"]],
      ["Руки",["biceps","triceps"]],
      ["Грудь + спина",["chest"].concat(BACK_ALL)]]
};

const BRO_TABLES = {
  bro_ant: {legs:BRO_ANT, upper:BRO_ANT_UPPER},
  bro_syn: {legs:BRO_SYN, upper:BRO_SYN_UPPER}
};

const SPLIT_TPL = {
  bro_ant: {ru:"Сплит: грудь+бицепс / спина+трицепс", byDays:true,                        minDays:3, maxDays:6},
  bro_syn: {ru:"Сплит: грудь+трицепс / спина+бицепс", byDays:true,                        minDays:3, maxDays:6},
  full:  {ru:"Фулбади",         parts:[["full","Всё тело"]],                             minDays:2, maxDays:4},
  ul:    {ru:"Верх / Низ",       parts:[["upper","Верх"],["lower","Низ"]],                minDays:2, maxDays:6},
  ppl:   {ru:"Пуш / Пул / Ноги", parts:[["push","Жим"],["pull","Тяга"],["legs","Ноги"]],  minDays:3, maxDays:6},
  upper: {ru:"Только верх",      parts:[["upper","Верх"]],                                minDays:2, maxDays:6}
};

function splitOptionsFor(days, legs){
  const out = ["auto"];
  Object.keys(SPLIT_TPL).forEach(k=>{
    const t = SPLIT_TPL[k];
    if(days < t.minDays || days > t.maxDays) return;
    if(t.byDays){
      const tables = BRO_TABLES[k];
      if(!tables) return;
      const table = legs ? tables.legs : tables.upper;
      if(!table || !table[days]) return;
      out.push(k);
      return;
    }
    if(!legs && k !== "upper") return;
    if(legs && k === "upper") return;
    out.push(k);
  });
  return out;
}

// Muscles of each day type, shared by the templates and the auto split.
const PARTS = { upper: UPPER.concat("core"), lower: GROUP.legs, full: ALL, push: GROUP.push, pull: GROUP.pull.concat("core"), legs: GROUP.legs };

function buildFromTemplate(pref, days, legs){
  const t = SPLIT_TPL[pref];
  if(!t) return null;
  if(t.byDays){
    const tables = BRO_TABLES[pref];
    if(!tables) return null;
    const table = legs ? tables.legs : tables.upper;
    const rows = table && table[days];
    if(!rows) return null;
    return {name: t.ru + " · " + days + " дн/нед",
            days: rows.map(r=>({name:r[0], muscles:r[1].slice()}))};
  }
  const seq = [];
  const seen = {};
  for(let i=0;i<days;i++){
    const part = t.parts[i % t.parts.length];
    const key = part[0];
    seen[key] = (seen[key]||0) + 1;
    const many = days > t.parts.length;
    const label = part[1] + (many ? " " + "АБВГДЕ".charAt(seen[key]-1) : "");
    seq.push({name: label, muscles: (PARTS[key]||ALL).slice()});
  }
  const label = (days % t.parts.length === 0)
    ? t.ru + " ×" + (days / t.parts.length)
    : t.ru + " · " + days + " дн/нед";
  return {name: label, days: seq};
}

function chooseSplit(days, legs, pref){
  if(pref && pref!=="auto" && splitOptionsFor(days, legs).indexOf(pref)>=0){
    const built = buildFromTemplate(pref, days, legs);
    if(built) return built;
  }
  let seq;
  if(!legs){
    const u=(k)=>({name:"Верх "+k, muscles:UPPER.concat("core")});
    if(days<=2) seq=[u("А"),u("Б")];
    else if(days===3) seq=[u("А"),u("Б"),u("В")];
    else if(days===4) seq=[u("А"),u("Б"),u("А2"),u("Б2")];
    else if(days===5) seq=[u("А"),u("Б"),u("А2"),u("Б2"),u("В")];
    else seq=[u("А"),u("Б"),u("А2"),u("Б2"),u("А3"),u("Б3")];
    return {name:"Только верх ×"+days, days:seq};
  }
  const mk=(key,label)=>({name:label, muscles:PARTS[key].slice()});
  if(days<=2){ seq=[mk("full","Всё тело А"),mk("full","Всё тело Б")]; return splitName("Фулбади ×2",seq); }
  if(days===3){ seq=[mk("full","Всё тело А"),mk("full","Всё тело Б"),mk("full","Всё тело В")]; return splitName("Фулбади ×3",seq); }
  if(days===4){ seq=[mk("upper","Верх А"),mk("lower","Низ А"),mk("upper","Верх Б"),mk("lower","Низ Б")]; return splitName("Верх/Низ ×2",seq); }
  if(days===5){ seq=[mk("push","Жим (пуш)"),mk("pull","Тяга (пул)"),mk("legs","Ноги"),mk("upper","Верх"),mk("lower","Низ")]; return splitName("Пуш/Пул/Ноги + Верх/Низ",seq); }
  seq=[mk("push","Жим А"),mk("pull","Тяга А"),mk("legs","Ноги А"),mk("push","Жим Б"),mk("pull","Тяга Б"),mk("legs","Ноги Б")];
  return splitName("Пуш/Пул/Ноги ×2",seq);
}
function splitName(name,days){ return {name, days}; }

function weeklyVolume(input){
  const expMul = {beg:0.7, int:1.0, adv:1.15}[input.level] || 1.0;
  const vol = {};
  MUSCLES.forEach(m=>{
    let base = BASE_VOL[m]*expMul;
    if(input.goal==="str") base *= 0.75;
    if(input.goal==="cut") base *= 0.9;
    if(input.goal==="maintain") base *= 0.45;
    if(input.emphasis && input.emphasis.indexOf(m)>=0) base *= 1.4;
    if(input.exclude && input.exclude.indexOf(m)>=0) base = 0;
    if(!input.legs && GROUP.legs.indexOf(m)>=0) base = 0;
    vol[m] = base>0 ? (input.goal==="maintain" ? clamp(round(base),2,9) : clamp(round(base),4,26)) : 0;
  });
  return vol;
}

// Continuous duration budget: keep the original 45/60/75/90-minute caps,
 // scale shorter sessions down and longer sessions conservatively up.
function sessionCap(minutes){
  minutes=clamp(Number(minutes)||75,20,180);
  return minutes<=90 ? Math.max(6,Math.floor(14+(minutes-45)*4/15)) : Math.min(34,26+Math.floor((minutes-90)/7.5));
}

function maxExercises(minutes, level){
  minutes=clamp(Number(minutes)||75,20,180);
  let n=clamp(4+Math.floor((minutes-45)/15),2,9);
  if(level==="beg") n=Math.min(n,5);
  return n;
}

function repScheme(goal, ex, isMain){
  if(ex.id==="kb_swing") return {reps:"10–15", rir:"3+"};
  if(goal==="maintain") return {reps:ex.t==="comp"?"6–10":"10–15", rir:"2–3"};
  if(goal==="str"){
    if(ex.t==="comp" && isMain) return {reps:"3–5", rir:"2"};
    if(ex.t==="comp") return {reps:"5–8", rir:"2"};
    return {reps:"6–10", rir:"1–2"};
  }
  if(goal==="hybrid"){
    if(ex.t==="comp" && isMain) return {reps:"4–6", rir:"2"};
    if(ex.t==="comp") return {reps:"6–10", rir:"1–2"};
    return {reps:"10–15", rir:"0–1"};
  }
  if(goal==="cut"){
    if(ex.t==="comp" && isMain) return {reps:"5–8", rir:"2"};
    if(ex.t==="comp") return {reps:"6–10", rir:"2"};
    return {reps:"12–20", rir:"0–1"};
  }
  if(ex.t==="comp") return {reps:"6–10", rir:"1–2"};
  return {reps:"10–15", rir:"0–1"};
}

// How many exercises a muscle's sets for one session are split into.
// A single eligibility filter is used by generation and the constructor.
function exerciseEligibility(input){
  input=input||{};
  const equipment=new Set(input.equipment && input.equipment.length ? input.equipment : ["bb","db","cable","machine","bw","kb"]);
  const limits=(input.limits||[]).filter(k=>Object.hasOwn(LIMITS,k)).map(k=>LIMITS[k]);
  const banned=new Set(limits.flatMap(l=>l.ban));
  return {limits, equipment, allows:e=>e.eq.some(k=>equipment.has(k))&&!banned.has(e.id)&&!(e.skilled&&input.level==="beg")};
}
function applyExerciseLimits(x,limits){
  limits.forEach(l=>{
    if(l.edit&&l.edit[x.id])Object.assign(x,l.edit[x.id]);
    if(l.reps&&l.reps[x.muscle])x.reps=l.reps[x.muscle];
  });
  return x;
}
function exerciseById(id){
  const e=EX.find(e=>e.id===id);
  if(!e)return null;
  const rs=repScheme("hyp",e,false);
  return {id:e.id,name:e.n,muscle:e.m,sets:3,reps:rs.reps,rir:rs.rir,cue:e.cue,stretch:!!e.stretch,type:e.t,eq:e.eq.slice()};
}
// Only substantial hip-extension movements can substitute for a glute slot
// despite a different catalogue primary muscle. Never use a generic secondary
// muscle tag as a 1:1 substitute (e.g. chest press for direct triceps work).
const GLUTE_ACCENT=new Set(["rdl","kb_rdl","bulgarian_split","kb_reverse_lunge","back_squat","leg_press","hack_squat","kb_goblet_squat"]);
function exerciseAlternatives(input, current, other, context){
  input=input||{};context=context||{};other=other||[];
  if(!current||!EX.some(e=>e.id===current.id)||((input.redflags||[]).length))return [];
  const {limits,equipment,allows}=exerciseEligibility(input);
  if(limits.some(l=>l.must===current.id))return [];
  const old=EX.find(e=>e.id===current.id), target=current.muscle;
  if((input.legs===false||input.scheme==="upper")&&GROUP.legs.includes(target))return [];
  const original=context.original||current, base=clamp(Number(original.sets)||2,1,5);
  const maintaining=input.goal==="maintain";
  const cap=maintaining?Math.floor(sessionCap(input.minutes)*.75):sessionCap(input.minutes);
  const used=other.reduce((sum,e)=>sum+(Number(e.sets)||0),0);
  const main=context.main!==false;
  const occupied=new Set(other.map(x=>x.id));
  const result=[];
  for(const e of EX){
    if(e.id===current.id||occupied.has(e.id)||!allows(e))continue;
    // Do not introduce a second version of a movement already assigned to
    // the same catalogue muscle (e.g. barbell RDL + kettlebell RDL).
    // If that overlap was already in the original slot, allow equipment swaps.
    if((e.pat!==old.pat||e.m!==old.m)&&other.some(x=>{
      const def=EX.find(y=>y.id===x.id);
      return def&&def.pat===e.pat&&def.m===e.m;
    }))continue;
    const accent=e.m!==target;
    if(accent&&!(target==="glutes"&&GLUTE_ACCENT.has(e.id)&&e.sec?.includes("glutes")))continue;
    // Ballistic swings are not a controlled strength/hypertrophy equivalent.
    if(e.skilled&&old.pat!==e.pat)continue;
    if(input.goal==="str"&&main&&old.t==="comp"&&e.t!=="comp")continue;
    // Preserve the allocated target-group work sets. An additional set for a
    // less direct movement is optional only within the existing session budget.
    // Repeated replacements always use the original slot, not the last increase.
    let sets=base;
    if(!maintaining&&(accent||(old.t==="comp"&&e.t==="iso"))&&sets<5&&used+sets+1<=cap)sets++;
    const rs=repScheme(input.goal||"hyp",e,main);
    const x=applyExerciseLimits({id:e.id,name:e.n,muscle:target,sets,reps:rs.reps,rir:rs.rir,cue:e.cue,stretch:!!e.stretch,type:e.t,
      eq:e.eq.slice(),primaryMuscle:e.m,secondaryMuscles:(e.sec||[]).slice()},limits);
    const samePattern=e.pat===old.pat, sameType=e.t===old.t;
    // An unchanged base count is valid even when legacy generator caps were
    // exceeded by a minimum-set floor. Never add beyond that time budget.
    const score=(accent?0:100)+(samePattern?30:0)+(sameType?10:0);
    result.push({exercise:x,accent,samePattern,sameType,score,equipment:e.eq.filter(k=>equipment.has(k))});
  }
  return result.sort((a,b)=>b.score-a.score||a.exercise.name.localeCompare(b.exercise.name,"ru"));
}

function exCount(nsets){ return nsets<=5?1 : nsets<=9?2 : 3; }

// pool holds only safe moves for this muscle (banned ones never come back).
// One exercise per movement pattern; the sets are split over the exercises actually chosen.
function pickExercises(pool, nsets, nEx, usedPat, goal, rot, first){
  const score = (e)=> (e.t==="comp"?2:0) + (e.stretch?1:0);
  pool = pool.slice().sort((a,b)=> score(b)-score(a));
  if(rot && pool.length>1){
    const k = rot % pool.length;
    pool = pool.slice(k).concat(pool.slice(0,k));
  }
  if(first) pool.sort((a,b)=> (b.id===first)-(a.id===first));
  const chosen=[];
  for(const e of pool){
    if(chosen.length>=nEx) break;
    if(usedPat.has(e.pat)) continue;
    usedPat.add(e.pat);
    chosen.push(e);
  }
  if(!chosen.length && pool.length) chosen.push(pool[0]);
  return chosen.map((e,i)=>{
    const rs = repScheme(goal, e, i===0 && e.t==="comp");
    const sets = clamp(Math.floor(nsets/chosen.length) + (i < nsets%chosen.length ? 1 : 0), goal==="maintain"?1:2, 5);
    return {id:e.id, name:e.n, muscle:e.m, sets, reps:rs.reps, rir:rs.rir, cue:e.cue, stretch:!!e.stretch, type:e.t, eq:e.eq.slice()};
  });
}

function generateProgram(input){
  input = Object.assign({level:"int", days:4, minutes:75, goal:"hyp", legs:true, emphasis:[], exclude:[]}, input||{});
  input.days = clamp(input.days,2,6);
  input.minutes=clamp(Math.round(Number(input.minutes)||75),20,180);
  const split = chooseSplit(input.days, input.legs, input.split);
  const vol = weeklyVolume(input);
  const maintaining=input.goal==="maintain", minSets=maintaining?1:2;
  // More movement variety with less total work, rather than a growth or strength peak.
  const cap = maintaining ? Math.floor(sessionCap(input.minutes)*0.75) : sessionCap(input.minutes);
  const maxEx = maintaining ? Math.min(8,maxExercises(input.minutes,input.level)+(input.minutes<=30?1:2)) : maxExercises(input.minutes, input.level);
  // Direct calf/core work takes priority over arm isolation when maintenance time is limited;
  // presses and pulls already load the arms.
  const priority = maintaining ? ["quads","chest","lats","hams","upback","glutes","sdelt","calves","core","rdelt","triceps","biceps","traps"]
    : ["quads","chest","lats","upback","hams","glutes","sdelt","triceps","biceps","rdelt","calves","traps","core"];
  const {limits:lims,allows} = exerciseEligibility(input);

  // Safe moves per muscle. A muscle takes one exercise per movement pattern, three at most.
  const pool = {}, pats = {};
  MUSCLES.forEach(m=>{
    pool[m] = EX.filter(e=> e.m===m && allows(e));
    pats[m] = Math.min(3, new Set(pool[m].map(e=>e.pat)).size);
  });
  const live = (m)=> vol[m]>0 && pats[m]>0;
  const listed = split.days.map(d=> priority.filter(m=> d.muscles.indexOf(m)>=0 && live(m)));

  // Keep the requested frequency when the selected split has an impossible day.
  // Rotate available muscles before allocating weekly sets, never clone a workout.
  const available=priority.filter(live);
  const adapted=available.length>0 && listed.some(ms=>!ms.length);
  if(adapted){
    const groups=Math.min(available.length, Math.ceil(input.days/2));
    split.name="По доступному инвентарю ×"+input.days;
    split.days.forEach((day,i)=>{
      listed[i]=available.filter((_,k)=>k%groups===i%groups);
      day.name="Тренировка "+"АБВГДЕ"[i];
    });
  }

  // A limit can require a move twice a week (face pull for shoulders): add its muscle to more days,
  // upper-body days with the fewest muscles first.
  const must = {};
  lims.forEach(L=>{
    const e = L.must && EX.filter(x=> x.id===L.must)[0];
    if(!e || !live(e.m) || pool[e.m].indexOf(e)<0) return;
    must[e.m] = e.id;
    const legDay = (i)=> listed[i].some(m=> UPPER.indexOf(m)>=0) ? 0 : 1;
    let n = listed.filter(ms=> ms.indexOf(e.m)>=0).length;
    listed.map((ms,i)=>i).filter(i=> listed[i].indexOf(e.m)<0)
      .sort((a,b)=> legDay(a)-legDay(b) || listed[a].length-listed[b].length)
      .forEach(i=>{ if(n<2){ listed[i] = priority.filter(m=> m===e.m || listed[i].indexOf(m)>=0); n++; } });
  });

  // 1. Muscles per session. Past the exercise cap the top three (and required ones) stay;
  // the other slots go to the muscles trained on the fewest days so far.
  const got = {};
  const plan = listed.map(ms=>{
    if(ms.length > maxEx){
      const head = ms.filter(m=> must[m]);
      ms.forEach(m=>{ if(head.length < Math.min(3, maxEx) && head.indexOf(m)<0) head.push(m); });
      const tail = ms.filter(m=> head.indexOf(m)<0).sort((a,b)=> (got[a]||0)-(got[b]||0));
      const picked = head.concat(tail).slice(0, maxEx);
      ms = ms.filter(m=> picked.indexOf(m)>=0);
    }
    ms.forEach(m=> got[m] = (got[m]||0)+1);
    return ms;
  });

  // 2. Sets: the weekly target spread over those sessions, then fitted into each session:
  // spare exercise slots go to muscles with many sets, 5 sets per exercise, then the set cap.
  const sum = (w)=> Object.keys(w).reduce((a,m)=> a+w[m], 0);
  const sess = plan.map(ms=>{
    const w = {}, slot = {};
    ms.forEach(m=>{ w[m] = Math.max(minSets, round(vol[m]/got[m])); slot[m] = 1; });
    let free = maxEx - ms.length, more = true;
    while(free>0 && more){
      more = false;
      ms.forEach(m=>{ if(free>0 && slot[m] < Math.min(pats[m], exCount(w[m]))){ slot[m]++; free--; more = true; } });
    }
    ms.forEach(m=>{ w[m] = Math.min(w[m], 5*slot[m]); });
    if(sum(w) > cap){
      const scale = cap/sum(w);
      ms.forEach(m=>{ w[m] = Math.max(minSets, round(w[m]*scale)); });
      // Trim the biggest; on a tie the lower-priority muscle gives up the set.
      let guard = 0;
      while(sum(w) > cap && guard++ < 100){
        let big = null;
        ms.forEach(m=>{ if(w[m] > minSets && (!big || w[m] >= w[big])) big = m; });
        if(!big) break;
        w[big] -= 1;
      }
    }
    return {w, slot};
  });

  // 3. Sets the caps cut go to other sessions of the same muscle that still have room,
  // the muscle furthest below its target first.
  const total = (m)=> sess.reduce((a,s)=> a+(s.w[m]||0), 0);
  const fits = (s,m)=> s.w[m]!=null && sum(s.w) < cap &&
    (s.w[m] < 5*s.slot[m] || (s.slot[m] < pats[m] && sum(s.slot) < maxEx));
  for(let guard=0; guard<500; guard++){
    let best = null;
    MUSCLES.forEach(m=>{
      const r = (vol[m]-total(m))/vol[m];
      if(!(r>0) || (best && r <= best.r)) return;
      const ss = sess.filter(s=> fits(s,m)).sort((a,b)=> a.w[m]-b.w[m] || sum(a.w)-sum(b.w));
      if(ss.length) best = {m, r, s:ss[0]};
    });
    if(!best) break;
    const s = best.s, m = best.m;
    if(s.w[m] >= 5*s.slot[m]) s.slot[m]++;
    s.w[m]++;
  }

  // 3b. Chest, back and legs come before the small groups: lift them towards 10 weekly sets with sets
  // taken from the smallest muscles of the same session. Only set counts move; every session keeps
  // its muscles and its number of exercises.
  const FLOOR = maintaining?4:10, MAIN = ["chest","lats","quads"];
  const DONORS = ["core","traps","calves","rdelt","biceps","triceps","sdelt","glutes","hams","upback"];
  const nEx = (s,m)=> Math.min(s.slot[m], exCount(s.w[m]));
  for(const m of MAIN){
    if(!live(m)) continue;
    for(let guard=0; guard<50 && total(m) < Math.min(FLOOR, vol[m]); guard++){
      // A session that trains m and has room in its exercises for one more set of it.
      const ss = sess.filter(s=> s.w[m]!=null && s.w[m]+1 <= 5*s.slot[m] && nEx(s,m)===Math.min(s.slot[m], exCount(s.w[m]+1)))
        .sort((x,y)=> x.w[m]-y.w[m]);
      let done = false;
      for(const s of ss){
        if(sum(s.w) < cap){ s.w[m]++; done = true; break; }
        // Full session: a small muscle gives up a set, keeping at least 2 and its exercise count.
        const d = DONORS.find(k=> s.w[k]!=null && s.w[k] > minSets && nEx(s,k)===Math.min(s.slot[k], exCount(s.w[k]-1)));
        if(d){ s.w[d]--; s.w[m]++; done = true; break; }
      }
      if(!done) break;
    }
  }

  // 4. Exercises.
  const days = split.days.map((d, di)=>{
    const usedPat = new Set();
    const items = [];
    plan[di].forEach(m=>{
      const w = sess[di].w[m];
      pickExercises(pool[m], w, Math.min(sess[di].slot[m], exCount(w)), usedPat, input.goal, di, must[m]).forEach(x=> items.push(x));
    });
    items.forEach(x=>applyExerciseLimits(x,lims));
    return {key:d.name, name:d.name, exercises:items};
  });

  const achieved = {};
  MUSCLES.forEach(m=> achieved[m]=0);
  days.forEach(d=> d.exercises.forEach(x=> achieved[x.muscle]+=x.sets));
  const skipped = MUSCLES.filter(m=> vol[m]>0 && !pats[m]);
  // Under 70% of the target: the sessions had no room for more.
  const shortfall = MUSCLES.filter(m=> vol[m]>0 && pats[m] && achieved[m] < 0.7*vol[m]);
  // Main muscles still under 9 sets after 3b: the only shortfall worth telling the user about.
  // For the user the back is lats and upper back together.
  const sets = (m)=> m==="lats" ? achieved.lats+achieved.upback : achieved[m];
  const thin = maintaining?[]:MAIN.filter(m=> live(m) && vol[m] >= 9 && sets(m) < 9);

  return {
    meta:{split:split.name, adapted, days:input.days, goal:input.goal, level:input.level, minutes:input.minutes, legs:input.legs},
    days,
    weeklyVolume:achieved,
    target:vol,
    progression: maintaining
      ? "Сохраняй привычные рабочие веса и повторы, оставляя 2–3 повтора в запасе. Прибавлять вес каждую неделю не нужно. Если несколько тренировок подряд заметно теряешь силу, проверь восстановление и немного увеличь объём при необходимости."
      : input.goal==="str"
      ? "Все подходы сделаны в верхе диапазона и в запасе ещё 2 повтора — добавь 2,5 кг на базе. В подсобке сначала добавляй повторы, потом вес."
      : input.goal==="cut"
      ? "Держи прежние веса на базе. Если вес на штанге падает две тренировки подряд, уменьши дефицит в еде, а не подходы."
      : "Добавляй по повтору в рамках диапазона. Выбил верх во всех подходах — прибавь вес: 2,5 кг на базе, 1–2 кг на изоляции.",
    skipped,
    shortfall,
    notes: (adapted ? ["В исходной схеме были пустые дни. Упражнения распределены по доступному инвентарю с учётом ограничений."] : []).concat(buildNotes(input, thin)),
    limitNotes: (input.limits||[]).map(k=> LIMITS[k] ? {title:LIMITS[k].ru, note:LIMITS[k].note} : null).filter(Boolean)
  };
}

function buildNotes(input, thin){
  const notes=[];
  if(!input.legs) notes.push("Ноги исключены: программа только на верх.");
  // One short line instead of a list: who is under 9 sets and what would help.
  if(thin.length){
    const TO={chest:"груди", lats:"спине", quads:"ногам"};
    const who=thin.map(m=>TO[m]), list=who.length>1 ? who.slice(0,-1).join(", ")+" и "+who[who.length-1] : who[0];
    const help=input.minutes<=45 ? "Помогут тренировки подольше." : input.days<=2 ? "Поможет ещё один день." : "Помогут ещё один день или тренировки подольше.";
    notes.push(list.charAt(0).toUpperCase()+list.slice(1)+" меньше 9 подходов в неделю. "+help);
  }
  // The same words the questionnaire used for these choices.
  const EMPH_RU={chest:"грудь", lats:"спина", sdelt:"плечи", biceps:"бицепс", triceps:"трицепс", quads:"ноги", glutes:"ягодицы", core:"пресс"};
  const emph=(input.emphasis||[]).map(m=>EMPH_RU[m]||MUSCLE_RU[m]).filter(Boolean);
  if(emph.length) notes.push("Акцент: "+emph.join(", ")+". Объём на них выше.");
  notes.push(input.goal==="maintain"?"Поддержание формы: меньше рабочих подходов, стабильная нагрузка, без обязательных рекордов и подходов до отказа. Если устал — снизь объём на неделю."
    : input.goal==="str"?"Сила: мало повторов на базе, отдых 3–5 минут, техника важнее веса."
    : input.goal==="hybrid"?"Сила и масса: тяжёлая база на 4–6 повторов и подсобка на рост мышц."
    : input.goal==="cut"?"Сушка: база остаётся тяжёлой, 5–8 повторов, чтобы сохранить мышцы. Изоляция на 12–20 повторов. Объём чуть ниже: в дефиците восстановление хуже."
    : "Масса: 6–15 повторов, отдых 1,5–3 минуты.");
  if(input.goal==="cut"){
    notes.push("Кардио: 2–3 раза по 20–30 минут или 8–10 тысяч шагов в день. Дефицит в еде оно не заменяет.");
    notes.push("Сушка идёт правильно, если вес тела падает, а веса на штанге держатся.");
  }
  if((input.equipment||[]).indexOf("kb")>=0) notes.push(input.goal==="maintain" ? "Гири: сохраняй подходящий вес; в односторонних упражнениях повторы указаны на каждую сторону." : "Гири: подбирай доступный вес. Если следующая гиря слишком тяжёлая, сначала прибавляй повторы; в односторонних упражнениях повторы указаны на каждую сторону.");
  return notes;
}

if(typeof module!=="undefined") module.exports = {generateProgram, MUSCLE_RU, MUSCLES, EX, LIMITS, SPLIT_TPL, splitOptionsFor, exerciseAlternatives, exerciseById};
