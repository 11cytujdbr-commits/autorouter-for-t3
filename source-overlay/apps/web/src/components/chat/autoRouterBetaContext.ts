// Narrowly bind a single inference to the requested operation. Difficulty comes from
// frozen V3's existing operation frame, not from length, topic words or the previous model.
import type { TopicTurn } from "./autoRouter.ts";
export type ContextKind = "continuation" | "work" | "return" | "literal";
export interface ContextScope {readonly turns:readonly TopicTurn[];readonly messages:number;readonly kind:ContextKind}
export interface ContextPlan {readonly operand:string;readonly scope:ContextScope}
const shift=/^(?:(?:another|new|different|unrelated|separate)\s+(?:topic|question|task)|(?:новая|другая|отдельная)\s+(?:тема|задача)|(?:новый|другой|отдельный)\s+вопрос|(?:сменим|меняем)\s+тему)[\s:,.!—–-]+/iu;
const filler=/^(?:(?:please|now|next|then|пожалуйста|теперь|дальше|давай|затем)[,\s]+){0,3}/iu;
const quoted=/«[^»]*»|“[^”]*”|"[^"]*"|\x60[^\x60]*\x60/gu;
const surface=/^(?:translate|rephrase|rewrite|copy|quote|repeat|extract|give (?:only|just)|return (?:only|just)|переведи|перефразируй|скопируй|перепиши|повтори|процитируй|выпиши|выведи только)(?=\s|$)/iu;
const returnTo=/^(?:(?:let['’]s\s+)?(?:return|go back|get back)\s+to|back to|(?:давай\s+)?(?:верн[её]мся|вернись|возвратимся|возвращаемся)\s+к)\s+(.+)$/iu;
// This is intentionally a bounded grammar: an added noun/verb such as "translate"
// prevents a continuation from inheriting the cost of the old task.
const continuationWords=/^(?:please|continue|keep|go|going|on|carry|ahead|proceed|move|pick|up|resume|finish|complete|take|do|let|lets|s|us|you|we|i|it|that|this|there|here|where|left|off|from|what|were|was|working|stopped|started|with|for|in|to|the|our|same|vein|next|remaining|rest|step|steps|part|stage|work|task|plan|still|and|now|then|дальше|далее|давай|давайте|пожалуйста|теперь|ну|и|а|мы|ты|это|эту|этот|тот|том|там|тут|где|же|с|со|в|к|на|по|над|до|того|этого|этом|предыдущ[\p{L}]*|прежн[\p{L}]*|текущ[\p{L}]*|последн[\p{L}]*|следующ[\p{L}]*|оставш[\p{L}]*|начат[\p{L}]*|продолж[\p{L}]*|возобнов[\p{L}]*|заверш[\p{L}]*|додела[\p{L}]*|переход[\p{L}]*|перейд[\p{L}]*|приступ[\p{L}]*|останови[\p{L}]*|закончи[\p{L}]*|мест[ае]|духе|шаг[\p{L}]*|этап[\p{L}]*|план[\p{L}]*|задач[\p{L}]*|работ[\p{L}]*|решени[\p{L}]*|разбор[\p{L}]*|част[\p{L}]*)$/iu;
function continuation(p:string) {
 const ns=p.toLowerCase().match(/[\p{L}]+/gu)??[];
 return ns.length>0 && ns.length<=18 && ns.every(w=>continuationWords.test(w)) &&
  /(?:продолж|дальше|далее|возобнов|заверш|додела|следующ|приступ|перейд|переход|continue|go on|keep going|carry on|pick up|resume|proceed|finish|next (?:step|part|stage)|the rest)/iu.test(p);
}
const genericRef=/^(?:а (?:это|тот)|сделай это|как раньше|как выше|да|нет|which one|the other one|like before|do that|yes|no)[.!?\s]*$/iu;
function usablePrior(t:TopicTurn) {
 const p=t.text.trim(), clean=p.replace(shift,"").replace(filler,"").replace(quoted," ").trim();
 return !t.boostSource && !!clean && p.length<4096 && !surface.test(clean) && !genericRef.test(clean) &&
   !/^(?:не\s|do not\s|don't\s)/iu.test(clean) && clean.split(/\s+/u).length>=4;
}
// Only an exact quoted operand (or one unambiguous bounded sentence) may be copied.
// No extra affirmative instruction may precede or follow it.
function boundedLiteral(text:string) {
 const masked=text.replace(quoted," @operand@ ").replace(/\s+/gu," ").trim();
 const m=masked.match(/^(.*?)(?:(?:просто|только|дословно|just|only|simply)\s+)*(?:скопируй|повтори|перепечатай|напечатай|процитируй|выпиши|copy|repeat|echo|print|quote)\s+(?:(?:только|дословно|фразу|слово|строку|текст|без кавычек|just|only|the|word|phrase|string|text|verbatim|without quotes)(?=[\s:])[:\s]*)*(?:@operand@|последнее предложение|the last sentence)(?:\s+(?:без кавычек|verbatim|without quotes))?[.!?\s]*$/iu);
 if(!m)return false;
 const prefix=(m[1]??"").trim();
 if(!prefix)return true;
 return prefix.length<=180 && /[;:.!?,—–-]$/u.test(prefix) &&
   prefix.slice(0,-1).split(/[;:.!?,—–]+/u).filter(x=>x.trim()).every(x=>
    /^(?:(?:[\p{L}-]+ ){0,3}не (?:надо |нужно )?[\p{L}-]+|(?:do not|don't|never|no need to)\s+[\p{L}-]+)(?:\s+[\p{L}-]+){0,7}$/iu.test(x.trim()) &&
    !/(?:\s(?:и|затем|and|then|but)\s)/iu.test(x));
}
function tokens(p:string) {return new Set((p.toLowerCase().replace(quoted," ").match(/[\p{L}\d_-]{3,}/gu)??[]).filter(w=>!/^(?:the|our|task|plan|work|project|снова|наш[\p{L}]*|задач[\p{L}]*|проект[\p{L}]*|план[\p{L}]*)$/iu.test(w)).map(w=>/^[а-яё]{7,}$/iu.test(w)?w.slice(0,-2):w));}
const termCache=new WeakMap<TopicTurn,ReadonlySet<string>>();
function priorTerms(t:TopicTurn) {let v=termCache.get(t);if(!v){v=tokens(t.text);termCache.set(t,v);}return v;}
function independent(p:string) {
 const clean=p.replace(filler,"").replace(quoted," ").trim();
 if(!clean || surface.test(clean) || /^(?:review|check) the (?:word|phrase|sentence)$/iu.test(clean) || /^(?:(?:а\s+)?(?:если|почему|зачем|который)|what if|what about|why|which one|не\s|do not\s|don't\s)/iu.test(clean))return false;
 // Semantic vetoes run on the frozen model's scoped (unquoted, non-negated) features
 // AFTER debounce. Do not maintain a second dictionary of engineering constraint terms here.
 return clean.split(/\s+/u).length>=3 &&
 (shift.test(p) || /^(?:[а-яё-]{2,}(?:й|и|ь|жи|шь|йте|ите|ьте)|(?:design|build|develop|implement|plan|optimi[sz]e|compare|analy[sz]e|audit|verify|validate|test|check|review|construct|devise|allocate|schedule|create|assess|evaluate|find|propose|give|produce|determine|prove|derive|work out|figure out|outline|examine|weigh|choose|generate|write)|(?:how (?:can|should|would) (?:we|I)|как (?:нам|лучше|можно)))(?=[\s,:])/iu.test(clean));
}
export function contextPlan(text:string,turns:readonly TopicTurn[]|undefined,messages:number):ContextPlan|null {
 if(!turns?.length||messages<=0||text.length>4096||!text.trim())return null;
 const p=text.trim(), make=(kind:ContextKind,operand:string):ContextPlan=>({operand,scope:{turns,messages,kind}});
 if(boundedLiteral(p))return make("literal",p);
 if(continuation(p)) {
  for(let i=turns.length-1;i>=Math.max(0,turns.length-4);i--) {
   const t=turns[i]!;
   if(!t.text.trim()||t.boostSource)return null;
   if(continuation(t.text))continue;
   return usablePrior(t)?make("continuation",t.text.trim()):null;
  }
  return null;
 }
 const ret=p.match(returnTo);
 if(ret) {
  const ref=(ret[1]??"").split(/[,.!?;:—–]/u)[0]?.trim()??"";
  const rest=(ret[1]??"").split(/[,.!?;:—–]/u).slice(1).join(" ").trim();
  if(!ref || ref.split(/\s+/u).length>7 || (rest && !continuation(rest)))return null;
  const keys=tokens(ref); if(!keys.size)return null;
  const hits=turns.slice(-12).filter(t=>usablePrior(t)&&[...keys].every(k=>priorTerms(t).has(k)));
  return hits.length===1 ? make("return",hits[0]!.text.trim()) : null;
 }
 return independent(p)?make("work",p.replace(shift,"")):null;
}
