// Frozen offline V2 shadow classifier. No calls to providers and no model training at runtime.
import packed from "./autoRouterLearnedModel.json" with { type: "json" };

const tiers = ["simple", "medium", "complex"] as const;
type Tier = (typeof tiers)[number];
export type LearnedDecision = { tier: Tier; rawTier: Tier; accepted: boolean; margin: number };
const textCap = 4096;
const featureCap = 2048;

const ops: readonly (readonly [string, RegExp])[] = [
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
const quotes= /«[^»]{0,4000}»|“[^”]{0,4000}”|"[^"\n]{0,4000}"|\x60[^\x60]{0,4000}\x60/gu;
const negEn=/(?:^|[;,.!?]\s*|\s+(?:and|but)\s+)(?:please\s+)?(?:do not|don't|don’t|never|no need to|skip)\s+[^;,.!?\n]{1,120}?(?=\s+(?:but|instead|then)\s+|[;,.!?\n]|$)/gu;
const negRu=/(?:^|[;,.!?]\s*|\s+(?:а|но)\s+)(?:пожалуйста\s*,?\s*)?(?:[^;,.!?\n]{1,45}?\s+)?(?:не надо|не нужно|не требуется|не)\s+(?:проектируй|проектировать|переводи|переводить|доказывай|доказывать|объясняй|объяснять|сравнивай|сравнивать|решай|решать|пиши|писать|копируй|повторяй|разрабатывай|реализуй)[^;,.!?\n]{0,60}?(?=\s+(?:а|но|вместо)\s+|[;,.!?\n]|$)/gu;

const structural: readonly (readonly [string, RegExp])[] = [
 ['proof',/дока[жз]|обосн|prove\b|proof\b|justify\b/],
 ['design',/спроектир|проектиру|design\b|architect\b/],
 ['translate',/переведи|перевод|translate\b|translation\b/],
 ['verbatim',/без кавычек|дословно|повтори|напечатай|скопируй|copy\b|verbatim|repeat\b|print\b/],
 ['exhaustive',/всех (исход|вариант|случа)|для каждого|кажд(ой|ую) вет|all (outcomes|cases|branches)|every (case|outcome|branch)|exhaustive/],
 ['negation',/\b(?:don't|do not|without|instead)\b|(?:^|\s)не\s|вместо|не нужно/],
 ['sequence',/затем|а потом|после этого|afterwards|and then|then\b/],
 ['compare',/сравн|отлич|compare|difference|trade.?off/],
 ['follow',/предыдущ|продолж|выше|этот вариант|continue|previous|that (one|approach)|above/]
];

// Action and operand rules are frozen with the weights; edit them only alongside a new model.
function normalizeFrame(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

function frame(input: string, context: readonly string[]): string {
  const raw = normalizeFrame(input);
  const unquoted = raw.replace(quotes, " qoperand ");
  const scope = unquoted.replace(negEn, " ").replace(negRu, " ");
  const tags = ops.filter(([, test]) => test.test(scope)).map(([tag]) => "act" + tag);
  if (unquoted !== raw) tags.push("hasoperand");
  if (scope !== unquoted) tags.push("hasnegatedaction");
  const notTasks = ["actconstraints", "actcontinue", "actsimpleformat", "hasoperand", "hasnegatedaction"];
  if (tags.filter(tag => !notTasks.includes(tag)).length > 1 && /(?:затем|а потом|а также|после этого|and then|then |also |as well as|next,)/u.test(scope)) tags.push("multipletasks");
  const refers = tags.includes("actcontinue") || /^(?:а (?:если|что|как)|и (?:если|что)|а второй|what (?:if|about)|and (?:if|what|the)|how about)/u.test(scope);
  let history = "";
  if (refers && context.length) {
    const prior = context.slice(-2).map(t => normalizeFrame(t.slice(0, 1024))).join(" ");
    history = ops.filter(([, test]) => test.test(prior)).map(([tag]) => "prior" + tag).join(" ");
  }
  return (scope + " " + tags.join(" ") + " " + history).trim();
}

function featureNormalize(text: string): string {
  const clipped = text.length <= featureCap ? text : text.slice(0, featureCap / 2) + " " + text.slice(-featureCap / 2);
  return clipped.normalize("NFKC").toLowerCase().replace(/ё/g, "е");
}

function features(text: string): Map<string, number> {
  const s = featureNormalize(text);
  // Match the training tokenizer: its second normalization includes a second clip.
  const words = (featureNormalize(s).match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 320);
  const counts = new Map<string, number>();
  const add = (key: string) => counts.set(key, 1 + (counts.get(key) ?? 0));
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!.slice(0, 48);
    add("w:" + word);
    if (i) add("b:" + words[i-1]!.slice(0,48) + " " + word);
    const marked = "^" + word + "$";
    for (let j = 0; j < marked.length; j++)
      for (const n of [3, 4]) if (j + n <= marked.length) add("c:" + marked.slice(j, j+n));
  }
  add("s:len" + [5, 12, 25, 55, 120, 9999].find(v => v >= words.length));
  if (/[«“"”»]/.test(s)) add("s:quoted");
  if ((s.match(/[.!?;]+/g) ?? []).length > 1) add("s:multi");
  const unquoted = s.replace(/«[^»]*»|"[^"]*"|“[^”]*”/g, " ");
  for (const [k,p] of structural) if (p.test(unquoted)) add("s:" + k);
  return counts;
}

function decode64(data: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(data), c => c.charCodeAt(0));
}
function unpack() {
  const { keys, idf, q, step, bias } = packed.learner;
  const bytes = decode64(idf), signed = new Int8Array(decode64(q).buffer);
  if (packed.version !== 2 || bytes.length !== keys.length * 4 || signed.length !== keys.length * 3 || bias.length !== 3)
    throw new Error("Invalid V2 classifier model");
  const view = new DataView(bytes.buffer);
  return {
    idf: Float32Array.from(keys, (_,i) => view.getFloat32(i*4, true)),
    weights: Float32Array.from(signed, n => n * step),
    index: new Map(keys.map((k,i) => [k,i] as const)),
    bias,
  };
}
let cached: ReturnType<typeof unpack> | undefined;
function softmax(logits: number[]): number[] {
  const mx = Math.max(...logits), exps = logits.map(x => Math.exp(x - mx));
  const sum = exps.reduce((a,b) => a+b, 0);
  return exps.map(x => x / sum);
}

function calibratedScores(input: string, context: readonly string[]): number[] {
  const m = cached ??= unpack();
  const active: [number, number][] = [];
  let lengthSquared = 0;
  for (const [key, count] of features(frame(input, context) || "unknown")) {
    const i = m.index.get(key);
    if (i === undefined) continue;
    const value = (1 + Math.log(count)) * m.idf[i]!;
    lengthSquared += value * value;
    active.push([i, value]);
  }
  const logits = [...m.bias], length = Math.sqrt(lengthSquared);
  for (const [i, value] of active) {
    const x = length ? value / length : value;
    for (let j=0; j<3; j++) logits[j] = logits[j]! + x * m.weights[3*i+j]!;
  }
  const cyr = (input.match(/[а-яё]/gi) ?? []).length, lat = (input.match(/[a-z]/gi) ?? []).length;
  const {by,global,temp} = packed.cal;
  const offsets = cyr+lat < 3 ? global : cyr/(cyr+lat) > .36 ? by.ru : by.en;
  return softmax(softmax(logits).map((p,i) => (Math.log(Math.max(p,1e-10)) + offsets[i]!) / temp));
}

/** The margin is the gap between the top two model scores, not a measured probability of correctness. */
export function predictLearnedComplexity(text: string, context: readonly string[] = []): LearnedDecision {
  const input = text.slice(0, textCap);
  const p = calibratedScores(input, context);
  const rawTier = tiers[p.indexOf(Math.max(...p))]!;
  const ranked = [...p].sort((a,b) => b-a), margin = ranked[0]! - ranked[1]!;
  const accepted = Boolean(input.trim()) && margin >= packed.cal.margin;
  return { tier: accepted ? rawTier : "medium", rawTier, accepted, margin };
}
