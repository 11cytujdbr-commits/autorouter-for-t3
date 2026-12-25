// Frozen V3 advisory runtime. No trainer, I/O, provider calls, timers or persistent state.
import packed from "./autoRouterLearnedV3Model.json" with { type: "json" };
const labels = ["simple","medium","complex"] as const;
const ops: readonly (readonly [string, RegExp])[] =[
 ['literal',/перепечат|напечат|скопиру|процитир|повтори|дословн|retype|repeat|echo|copy|verbatim|print (?:the|exact|this|only)/u],
 ['translate',/переведи|перевод|translate|translatio/u],
 ['edit',/исправь (?:опечат|регистр|пунктуа|орфограф)|удали (?:кавыч|пробел)|uppercase|lowercase|typo|spelling|punctuation|strip (?:spaces|quotes)/u],
 ['lookup',/сколько букв|сколько раз|подсчитай|посчитай|вычисли|переведи в|столиц|count|calculate|convert|how many|capital of|what is|what's/u],
 ['explain',/объясни|поясни|почему|объяснен|explain|why |how (?:does|do|can|would)|как (?:работ|сдел|сохран|настро)/u],
 ['compare',/сравн|сопостав|плюсы и минусы|compar|contrast|trade.?off|pros and cons|difference between|чем отлич/u],
 ['design',/спроектир|разработай|архитектур|предложи (?:схему|архитектуру)|план внедрения|design|architect|devise|migration plan|migration strategy/u],
 ['prove',/докаж|доказательств|обоснуй|prove|proof|justify|demonstrate that/u],
 ['exhaustive',/всех (?:исход|случа|вариант)|все (?:исход|случа|вариант)|кажд(?:ого|ой) (?:случа|вет|исход)|дерево решени|all (?:cases|outcomes|possibilit|branches)|every (?:case|outcome|branch)|decision tree|exhaustiv/u],
 ['analysis',/диагност|найди (?:причин|ошибк)|отлад|воспроизвед|diagnos|debug|root cause|trace (?:the |a )?(?:fault|error)|troubleshoot/u],
 ['implement',/реализуй|напиши (?:код|функци|скрипт|прилож)|implement|write (?:a |an )?(?:function|script|application)|build (?:a |an )?(?:service|system)/u],
 ['constraints',/ограничен|гарант|без потери|отказ|сбо[йя]|восстанов|конфликт|одновременн|согласованн|constraints?|guarantee|without loss|recover|failure|conflict|concurrent|simultaneous|consisten/u],
 ['summary',/сократи|резюм|перескаж|summari|summariz|shorten|rephrase|rewrite/u],
 ['simpleformat',/в одно слово|только (?:слово|число|перевод)|just (?:the |one )?(?:word|number|translation)|one.word answer/u],
 ['continue',/предыдущ|выше|вернись|продолж|этот подход|тот вариант|earlier|above|previous|continue|that approach|the second option/u],
];
const frameQuotes= /«[^»]{0,4000}»|“[^”]{0,4000}”|"[^"\n]{0,4000}"|\x60[^\x60]{0,4000}\x60/gu;
const negEn=/(?:^|[;,.!?]\s*|\s+(?:and|but)\s+)(?:please\s+)?(?:do not|don't|don’t|never|no need to|skip)\s+[^;,.!?\n]{1,120}?(?=\s+(?:but|instead|then)\s+|[;,.!?\n]|$)/gu;
const negRu=/(?:^|[;,.!?]\s*|\s+(?:а|но)\s+)(?:пожалуйста\s*,?\s*)?(?:[^;,.!?\n]{1,45}?\s+)?(?:не надо|не нужно|не требуется|не)\s+(?:проектируй|проектировать|переводи|переводить|доказывай|доказывать|объясняй|объяснять|сравнивай|сравнивать|решай|решать|пиши|писать|копируй|повторяй|разрабатывай|реализуй)[^;,.!?\n]{0,60}?(?=\s+(?:а|но|вместо)\s+|[;,.!?\n]|$)/gu;
function frame(text: string, ctx: readonly string[]){
 const raw=norm(String(text).slice(0,cap)), unquoted=raw.replace(frameQuotes,' qoperand '), scope=unquoted.replace(negEn,' ').replace(negRu,' '), tags=ops.filter(([,test])=>test.test(scope)).map(([tag])=>'act'+tag);
 if(unquoted!==raw)tags.push('hasoperand'); if(scope!==unquoted)tags.push('hasnegatedaction');
 const classes=tags.filter(x=>!['actconstraints','actcontinue','actsimpleformat','hasoperand','hasnegatedaction'].includes(x));
 if(classes.length>1&&/(?:затем|а потом|а также|после этого|and then|then |also |as well as|next,)/u.test(scope))tags.push('multipletasks');
 const refers=tags.includes('actcontinue')||/^(?:а (?:если|что|как)|и (?:если|что)|а второй|what (?:if|about)|and (?:if|what|the)|how about)/u.test(scope);
 let h=''; if(refers&&ctx.length){const prior=ctx.slice(-2).map(t=>norm(String(t).slice(0,1024))).join(' ');h=ops.filter(([,test])=>test.test(prior)).map(([k])=>'prior'+k).join(' ');}
 return {text: (scope+' '+tags.join(' ')+' '+h).trim(),tags,contextUsed:!!h};
}

const norm=(t: string)=>String(t??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/\s+/gu,' ').trim();
const cap=4096, clip=(t: string)=>t.length<=cap?t:t.slice(0,cap/2)+' '+t.slice(-cap/2);
const toks=(s: string): string[]=>s.match(/[\p{L}\p{N}]+/gu)||[];
const quotes=/«[^»]*»|“[^”]*”|‘[^’]*’|"[^"\n]*"|\x60[^\x60]*\x60|'[^'\n]+'/gu;
// KMP only collapses a *whole exact periodic instruction* ending in sentence punctuation;
// never strip duplicate substrings or transform the actual quoted/list operands.
function taskView(text: string){
 const raw=norm(clip(text)), v=raw.replace(/([.!?;])\s+/gu,'$1');
 if(v.length<2||!/[.!?]$/u.test(v))return {text:raw,copies:1};
 const l=new Uint16Array(v.length);
 for(let i=1,j=0;i<v.length;i++){while(j&&v[i]!==v[j])j=l[j-1]!;if(v[i]===v[j])j++;l[i]=j;}
 const p=v.length-l[v.length-1]!,n=v.length/p;
 if(!Number.isInteger(n)||n<2||p<4||!/[.!?]/u.test(v[p-1]!))return {text:raw,copies:1};
 // Restore original spaces from the first period. Only classification uses this view.
 let end=0,used=0;
 while(end<raw.length&&used<p){const ch=raw[end++]!;used++;if(/[.!?;]/u.test(ch))while(raw[end]===' ')end++;}
 return {text:raw.slice(0,end).trim(),copies:n};
}
const cues={
 lookup:/сколько|како[йяе]|как называется|назови|что значит|what(?:'s| is| are)|how many|which|give me the name|identify/u,
 local:/единиц|перевести в|сколько минут|во сколько|когда .*законч|начинается в|what time|how long|what.*end|starts at|convert|unit of/u,
 literal:/перепечат|дослов|скопир|напечат|инициал|опечат|регистр|пунктуац|capitalize|initials|verbatim|copy|print|retype|punctuation|typo/u,
 example:/контрпример|пример|проиллюстр|покажи на|counterexample|example|illustrate|demonstrat/u,
 compare:/сравн|отлич|плюсы|минусы|compare|differ|contrast|trade.off|versus/u,
 explain:/почему|объясн|поясн|разбер|причин|why\b|explain|interpret|account for/u,
 analyze:/определите|выведи|вывести|охарактериз|найди все|обосну|докаж|доказ|derive|characteri[sz]e|justify|prove|proof|establish/u,
 build:/спроект|разработ|реализ|алгоритм|разработать|design|develop|algorithm|implement|protocol|construct/u,
 distinguish:/при каких услов|противореч|отличить|гаранти|неоднознач|невозмож|necessary|sufficient|distinguish|contradict|ambigu|impossib|infeasible|guarantee/u,
 complete:/каждого исход|всех (?:исход|вариант|случа)|для каждого|исчерпыва|всевозмож|all (?:cases|outcomes|solutions|possib|optima)|every (?:case|outcome|solution|optim)|exhaustiv|completeness/u,
 recovery:/откат|сбо[йяе]|восстанов|перезапуск|rollback|recovery|crash|restart|recoverable/u,
 concurrency:/параллел|одновремен|независим|гонк|concurrent|race|simultaneous|independen/u,
 optimize:/оптим|минимиз|максимиз|наименьш|наибольш|optim|minimi[sz]|maximi[sz]|objective/u,
 bound:/не менее|не более|как минимум|как максимум|огранич|при условии|не допуска|within|at least|at most|subject to|constraints?|must never/u,
 check:/проверь|проверить|тест|инвариант|test|verify|invariant|validation/u,
 dependency:/с учетом|без потерь|не теря|кроме|исключени|не наруш|вместе с|except|unless|without (?:los|break)|preserv|respecting|depends on/u,
 multi:/затем|а потом|а также|после этого|во-вторых|\bthen\b|\balso\b|as well as|secondly/u,
};
function extractV3(text: string, context: readonly string[]){
 const view=taskView(text),scoped=view.text.replace(quotes,' qoperand '),f=frame(scoped,context);
 const base=f.text, words=toks(base).slice(0,360),v=new Set<string>();
 const tag=(k: string)=>v.add('s:'+k), hit=new Set<string>();
 for(const [k,re] of Object.entries(cues))if(re.test(base)){hit.add(k);tag(k);}
 for(const k of f.tags)tag(k);
 if(scoped!==view.text)tag('hasoperand');
 for(const k of words)if(/^prior[a-z]+$/.test(k))tag(k);
 for(let i=0;i<words.length;i++){
  const w=words[i]!.slice(0,40);v.add('w:'+w);if(i)v.add('b:'+words[i-1]!.slice(0,40)+' '+w);
  const a='^'+w+'$';for(let j=0;j<a.length-2;j++)for(const n of [3,4])if(j+n<=a.length)v.add('c:'+a.slice(j,j+n));
 }
 const requirements=['recovery','concurrency','optimize','bound','check','dependency','complete','distinguish'].filter(k=>hit.has(k)).length;
 if(requirements>=2)tag('joint_constraints');if(requirements>=3)tag('interacting_constraints');
 if((hit.has('build')||hit.has('analyze'))&&requirements>=1)tag('reason_with_constraints');
 if(hit.has('example')&&(hit.has('explain')||hit.has('compare')))tag('demonstrate_relation');
 const raw=view.text, time=/\b\d{1,2}:\d{2}\b/u.test(raw)&&/\b\d+(?:[.,]\d+)?\s*(?:час|минут|hours?|hrs?|minutes?|mins?)/u.test(raw);
 const singleTime=time&&/(?:во сколько|когда|сколько времени|what time|when|at what time)/u.test(raw)&&
  !/(?:часов[а-я]* пояс|переход|полноч|перерыв|смен[а-я]* час|отдых|сверхуроч|переработ|пересад|друг[а-я]* день|timezone|time zone|daylight|overnight|midnight|break|holiday|overtime|connection|different day|\bif\b|если|докаж|объясн|обосну|на все|затем|\bthen\b|\bprove\b|\bexplain\b)/u.test(raw)&&
  !requirements&&!hit.has('build')&&!hit.has('analyze')&&!hit.has('multi')&&((raw.match(/\d{1,2}:\d{2}/g)||[]).length===1)&&((raw.match(/\d+(?:[.,]\d+)?\s*(?:час|минут|hours?|hrs?|minutes?|mins?)/gu)||[]).length===1)&&((raw.match(/\d+(?::\d+|[.,]\d+)?/gu)||[]).length===2);
 if(time)tag('time_duration');if(singleTime)tag('one_step_time');
 return {features:v,copies:view.copies,contextUsed:f.contextUsed,workload:{inputChars:text.length},singleTime};
}


function unpack() {
 const {keys,idf,q,step,bias}=packed.learner;
 const raw=Uint8Array.from(atob(idf),s=>s.charCodeAt(0));
 const signed=Int8Array.from(atob(q),s=>s.charCodeAt(0));
 if (packed.version!==3||raw.length!==4*keys.length||signed.length!==3*keys.length||bias.length!==3||packed.offset.length!==3) throw Error("Invalid V3 model");
 const bytes=new DataView(raw.buffer);
 return {index:new Map(keys.map((k,i)=>[k,i] as const)),idf:Float32Array.from(keys,(_,i)=>bytes.getFloat32(4*i,true)),w:Float32Array.from(signed,n=>n*step),bias,offset:packed.offset};
}
let cached: ReturnType<typeof unpack> | undefined;

/** Nonempty is not a confidence guarantee. Scores and margin are classifier diagnostics only. */
export function inferAutoRouterLearnedV3(text: string, context: readonly string[] = [], contextDiagnostics=false) {
 const m=cached??=unpack(), f=extractV3(text,context), v: [number,number][]=[];
 let squared=0;
 for(const k of f.features){const i=m.index.get(k); if(i===undefined)continue;const x=m.idf[i]!;v.push([i,x]);squared+=x*x;}
 const logits=[...m.bias], magnitude=Math.sqrt(squared);
 for(const [i,t] of v){const x=magnitude?t/magnitude:t;for(let j=0;j<3;j++)logits[j]=logits[j]!+x*m.w[3*i+j]!;}
 const z=logits.map((n,j)=>n+m.offset[j]!),max=Math.max(...z),exps=z.map(n=>Math.exp(n-max)),sum=exps.reduce((a,b)=>a+b,0),p=exps.map(n=>n/sum);
 const raw=labels[p.indexOf(Math.max(...p))]!,label=f.singleTime?labels[0]:raw,rank=[...p].sort((a,b)=>b-a);
 const expensiveWork=contextDiagnostics && (["s:actdesign","s:actanalysis","s:actimplement","s:actprove","s:actexhaustive","s:joint_constraints","s:reason_with_constraints","s:interacting_constraints"].some(k=>f.features.has(k)) || (f.features.has("s:actconstraints") && !f.features.has("s:actliteral") && !f.features.has("s:acttranslate")));
 return {label,tier:label,raw,rawTier:raw,p,...(contextDiagnostics ? {expensiveWork} : {}),margin:rank[0]!-rank[1]!,accepted:/\S/u.test(text),decision:f.singleTime?"single-clock-operation" as const:"learned" as const,copies:f.copies,contextUsed:f.contextUsed,workload:f.workload};
}
