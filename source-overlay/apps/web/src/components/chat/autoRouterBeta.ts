// Debounced frozen V3 estimate for standalone drafts or narrowly bound context work.
import {contextPlan, type ContextScope} from "./autoRouterBetaContext.ts";
// No classifier score is interpreted as a confidence or quality guarantee.
import type { AutoRouterClassification, AutoRouterInput } from "./autoRouter.ts";
export interface BetaEstimate {
  readonly tier: "simple" | "medium" | "complex";
  readonly accepted: boolean;
  readonly copies: number;
  readonly expensiveWork?: boolean;
  readonly decision: "single-clock-operation" | "learned";
}
export interface BetaReceipt { readonly text: string; readonly estimate: BetaEstimate; readonly scope?: ContextScope | undefined }
const results = new WeakMap<object, BetaReceipt>();
export function storeBetaReceipt(draft: object, text: string, estimate: BetaEstimate, scope?: ContextScope) {
  results.set(draft, {text: text.trim(), estimate, scope});
}
export function readBetaReceipt(draft: object | null | undefined, text: string) {
  const receipt = draft && results.get(draft);
  return receipt?.text === text.trim() ? receipt : undefined;
}
export function clearBetaReceipt(draft: object) { results.delete(draft); }
export function betaEligible(text: string, history: boolean, messages: number, attachments: number) {
  return !history && !messages && !attachments && text.length <= 4096 && /\S/u.test(text);
}

const strength = { simple: 0, medium: 1, complex: 2 } as const;
const explicitSimple = new Set(["arithmetic","literal-operation","simple-edit","simple-lookup"]);
// A single translation operand, after a negated instruction. No trailing second task.
const negatedTranslation = /^(?:(?:[\p{L}-]+ ){1,3}не [\p{L}-]+|не [\p{L}-]+(?: [\p{L}-]+){1,3}|(?:do not|don't) [a-z-]+(?: [a-z-]+){0,4})[.!;]\s*(?:(?:напиши|дай) (?:только )?(?:[\p{L}-]+ )?перевод слова|переведи (?:только )?слово|translate (?:only )?(?:the word )?)\s*["«“']?[\p{L}-]+["»”']?(?: (?:into|to) [a-z]+)?[.?!]?$/iu;
export function guardedBetaClassification(input: AutoRouterInput, base: AutoRouterClassification) {
  const r = input.betaReceipt, p = input.prompt.trim(), v = r?.estimate;
  if (!input.enabled || !input.config?.learnedRoutingBeta || !r || r.text !== p || !v?.accepted ||
      (input.attachmentCount ?? 0)>0 || base.signals.some(s=>s.startsWith("user-") || explicitSimple.has(s))) return base;
  const hasHistory = input.hasExistingContext || !!input.recentTurns?.length || !!input.messageCount;
  if (hasHistory || r.scope) {
    // A computed receipt is bound to the exact user-history snapshot AND message count.
    // No dispatch inference or carry-over if a queued reply, edit or topic switch raced the preview.
    if (!input.hasExistingContext || !r.scope || r.scope.turns!==input.recentTurns ||
        r.scope.messages!==input.messageCount) return base;
    const plan=contextPlan(p,input.recentTurns,input.messageCount);
    if (!plan || plan.scope.kind!==r.scope.kind) return base;
    if (plan.scope.kind==="literal") {
      if(base.tier==="simple" || base.tier==="followup")return base;
      return {...base,tier:"simple" as const,intent:"lookup" as const,score:0,preferredEffort:"low" as const,suggestUltra:false,reason:"V3: bounded operation",signals:[...base.signals,"beta-simple"]};
    }
    if(v.tier!=="complex" || !v.expensiveWork || base.tier==="complex" ||
       (base.tier==="followup" && plan.scope.kind==="work"))return base;
    if (plan.scope.kind!=="work") {
      // Do not override a user-selected keyword tier for the previous task.
      const target=plan.operand.toLowerCase();
      if ([...(input.config.simpleKeywords??[]),...(input.config.mediumKeywords??[]),...(input.config.complexKeywords??[])].some(k=>k && target.includes(k.toLowerCase()))) return base;
    }
    return {...base,tier:"complex" as const,score:8,preferredEffort:"high" as const,suggestUltra:false,
      reason:plan.scope.kind!=="work"?"V3: continuing earlier work":"V3: current work requirements",
      signals:[...base.signals,"beta-complex"]};
  }
  if (!betaEligible(input.prompt,false,0,0) || base.tier==="followup" || v.tier===base.tier) return base;
  let reason: string;
  if (strength[v.tier] < strength[base.tier]) {
    // Do not lower protected complex tasks on a learned label. Accept only tightly bounded
    // word translation or identical copies of the same single-clock task.
    if(v.tier !== "simple") return base;
    const norm = p.toLowerCase().replace(/([.!?;])\s+/gu,"$1").trim();
    const chars = norm.length / v.copies, unit = norm.slice(0, chars);
    const plainClock = /^(?:(?:смена|урок|занятие|рейс|поездка) (?:начинается|начался|началась) в \d{1,2}:\d{2} и длится \d+ (?:часа?|часов|минут[ыа]?)\.(?:когда|во сколько) (?:он[ао]? )?(?:закончится|завершится)|(?:the |a |my )?(?:shift|class|trip|lesson) starts at \d{1,2}:\d{2} and lasts \d+ (?:hours?|minutes?)\.(?:when|what time) (?:does|will) it (?:end|finish))\?$/iu;
    const repeatedClock = v.copies > 1 && Number.isInteger(chars) && norm === unit.repeat(v.copies) && plainClock.test(unit) && v.decision === "single-clock-operation" && !base.suggestUltra &&
      !/[\x60<>]/u.test(p);
    if (!repeatedClock && !negatedTranslation.test(p)) return base;
    reason="V3: bounded operation";
  } else {
    reason="V3: higher effort";
  }
  return {...base,tier:v.tier,score:v.tier==="complex"?8:v.tier==="medium"?3:0,
    preferredEffort:v.tier==="complex"?"high" as const:v.tier==="medium"?"medium" as const:"low" as const,
    suggestUltra:false,reason,signals:[...base.signals, "beta-"+v.tier]};
}
