import { GUIDE_NAMES } from "./guide-names.js";

const parts = new Set(["elbow","wrist","knee","shoulder","pelvis","chest","sole"]);
export const GUIDE_RULES = `
В чате можно показать ролик из списка ниже. В ответе про технику или на просьбу показать движение дай короткое объяснение и добавь в самом конце отдельную строку [[guide:ID:часть]]. Например [[guide:ohp:elbow]]. Часть — elbow, wrist, knee, shoulder, pelvis, chest, sole или auto. Для замены можно добавить до трёх строк только для предложенных упражнений. Для других вопросов, боли, питания, числа подходов и отдыха не добавляй строк. Если неясно, какое упражнение имеется в виду, уточни его без ролика. Не выдумывай ID.
` + Object.entries(GUIDE_NAMES).map(([id,title])=>id+" "+title).join("\n");

export function guideReply(raw, enabled) {
  const guides=[];
  const a=raw.replace(/\[\[guide:([^\]\n]*)\]\]/gi, (_,code)=>{
    const [id,focus]=code.trim().split(":");
    if(enabled && Object.hasOwn(GUIDE_NAMES,id) && guides.length<3 && !guides.some(g=>g.id===id)){
      guides.push({id,focus:parts.has(focus)?focus:null});
    }
    return "";
  }).trim();
  return {a, ...(guides.length ? {guides} : {})};
}
