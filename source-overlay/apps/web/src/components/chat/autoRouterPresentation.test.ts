import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  compactAutoRouterModelLabel,
  formatAutoRouterApprovalTitle,
  formatAutoRouterDisplayDetail,
  localizeAutoRouterReason,
  formatQuotaResetCountdown,
  selectQuotaPanelTarget,
  autoRouterDiagnosticRows,
  disambiguateCatalogLabel,
  localizeConfiguredSlotIssue,
} from "./autoRouterPresentation.ts";

const decision = {
  shortLabel: "GPT-6.2-Astra High",
  reason: "architecture · engineering",
  selection: { instanceId: "opencode", model: "openai/gpt-6.2-astra" },
  requiresApproval: true,
  approvalOptions: [],
  approvalTitle: "Complex prompt - confirm GPT-6.2-Astra?",
  suggestUltra: false,
  keptCurrent: false,
  providerUnavailable: false,
} as const;

describe("AutoRouter presentation", () => {
  it("shortens GPT labels without losing version, model, or effort", () => {
    assert.equal(compactAutoRouterModelLabel(decision.shortLabel), "6.2 Astra High");
    assert.equal(compactAutoRouterModelLabel("Claude Sonnet 5.5 High"), "Claude Sonnet 5.5 High");
    assert.equal(compactAutoRouterModelLabel("Gemini Helium Medium"), "Gemini Helium Medium");
  });
  it("localizes a multi-topic reason and keeps English unchanged", () => {
    assert.equal(localizeAutoRouterReason(decision.reason, true), "архитектура · инженерия");
    assert.equal(localizeAutoRouterReason(decision.reason, false), decision.reason);
    assert.equal(localizeAutoRouterReason("custom rule · custom-name", true), "пользовательское правило · custom-name");
    assert.equal(localizeAutoRouterReason("related task · long thread (15)", true), "связь с предыдущей темой · длинный чат (15)");
  });
  it("localizes approval copy without changing the model", () => {
    assert.equal(formatAutoRouterApprovalTitle(decision, true), "Сложный запрос — подтверди модель");
    assert.equal(formatAutoRouterApprovalTitle(decision, false), decision.approvalTitle);
    assert.equal(formatAutoRouterApprovalTitle({...decision, approvalTitle: "Boost reply - choose a model"}, true), "Усиление ответа — выбери модель");
  });
  it("retains full model, provider, reason, and approval details in the tooltip", () => {
    assert.equal(formatAutoRouterDisplayDetail(decision, true), "GPT-6.2-Astra High · opencode · архитектура · инженерия · Требуется подтверждение");
    assert.match(formatAutoRouterDisplayDetail({...decision, requiresApproval: false, keptCurrent: true}, true), /Текущая модель сохранена/);
  });
});


describe("Quota reset display", () => {
  const now = Date.parse("2026-12-25T01:00:00Z");
  it("counts time until a weekly reset in both locales", () => {
    assert.equal(formatQuotaResetCountdown("2026-12-27T15:15:00Z", now, true), "Сброс через 2д 14ч 15м");
    assert.equal(formatQuotaResetCountdown("2026-12-27T15:15:00Z", now, false), "Resets in 2d 14h 15m");
  });
  it("supports reset timestamps with offsets", () => {
    assert.equal(formatQuotaResetCountdown("2026-12-25T09:30:00+03:00", now, true), "Сброс через 5ч 30м");
  });
  it("never promises restored quota when the reported time has passed", () => {
    assert.equal(formatQuotaResetCountdown("2026-12-25T00:59:00Z", now, true), "Срок прошёл · ждём обновления");
  });
  it("displays missing or invalid timestamps honestly", () => {
    assert.equal(formatQuotaResetCountdown(null, now, true), "Время сброса не указано");
    assert.equal(formatQuotaResetCountdown("not-a-date", now, false), "Reset time not provided");
  });
  it("handles the final minute", () => {
    assert.equal(formatQuotaResetCountdown("2026-12-25T01:00:29Z", now, true), "Сброс менее чем через 1 мин");
  });
  it("keeps existing translated replay titles", () => {
    assert.equal(formatAutoRouterApprovalTitle({...decision, approvalTitle: "Повторить запрос?"}, true), "Повторить запрос?");
  });
});


describe("Quota detail target", () => {
  it("uses an explicitly picked provider rather than the previous session", () => {
    assert.deepEqual(selectQuotaPanelTarget("codex", "gpt-6.2-astra", {providerInstanceId: "antigravity", model: "gemini-helium"}), {providerInstanceId: "antigravity", model: "gemini-helium"});
  });
  it("preserves native default target for the slash command", () => {
    assert.deepEqual(selectQuotaPanelTarget("opencode", "gpt-6.2-sol"), {providerInstanceId: "opencode", model: "gpt-6.2-sol"});
  });
  it("does not invent a default target", () => {
    assert.equal(selectQuotaPanelTarget(null, null), null);
  });
});


describe("Local route diagnostics", () => {
  const sample = {...decision, tier: "complex", intent: "design", effort: "high", usedFallback: false} as const;
  const rows = (d: Parameters<typeof autoRouterDiagnosticRows>[0], isRu = true) => Object.fromEntries(autoRouterDiagnosticRows(d, isRu).map(r => [r.label, r.value]));
  it("explains the complexity, effort and provider without sending a request", () => {
    const r = rows(sample);
    assert.equal(r["Сложность"], "Сложная");
    assert.equal(r["Провайдер"], "opencode");
    assert.equal(r["Усилие"], "high");
    assert.equal(r["Подтверждение"], "Нужно");
  });
  it("distinguishes keeping the current model from a real fallback", () => {
    assert.equal(rows({...sample, keptCurrent: true})["Решение"], "Текущая модель сохранена");
    assert.equal(rows({...sample, usedFallback: true})["Решение"], "Выбран резервный вариант");
    assert.equal(rows({...sample, providerUnavailable: true, keptCurrent: true})["Решение"], "Нет подходящей доступной модели");
  });
  it("does not invent a reasoning level for providers without one", () => {
    assert.equal(rows({...sample, effort: null}, false)["Effort"], "Not set / default");
  });
});

describe("Configured tier display", () => {
  it("translates explicit replacement reasons", () => {
    assert.equal(localizeAutoRouterReason("configured model: model excluded",true),"Заданная модель: модель исключена правилами");
    assert.equal(localizeConfiguredSlotIssue("provider missing",false),"provider missing");
  });
  it("shows IDs only for duplicate labels", () => {
    const rows=[{id:"a", name:"Codex"},{id:"b",name:"Codex"},{id:"g",name:"Gemini"}];
    const label=(row: typeof rows[number])=>disambiguateCatalogLabel(row,rows,r=>r.name,r=>r.id);
    assert.deepEqual(rows.map(label),["Codex [a]","Codex [b]","Gemini"]);
  });
});

describe("Research diagnostics",()=>{
  const base={...decision,tier:"medium",intent:"build",effort:"high",usedFallback:false} as const;
  it("distinguishes model and native agent scores",()=>{
    const r=autoRouterDiagnosticRows({...base,driverKind:"antigravity",selection:{instanceId:"agy",model:"gemini-helium"}},false);
    assert.equal(r.find(x=>x.label==="AA Index")?.value,"50 (v5.1.1)");
    assert.equal(r.find(x=>x.label==="AA Coding Agent")?.value,"47 (v2.1)");
  });
  it("does not copy Codex agent benchmarks into OpenCode or invent scores for unknown models",()=>{
    const r=autoRouterDiagnosticRows({...base,driverKind:"opencode",selection:{instanceId:"opencode",model:"openai/gpt-6.3-astra"}},false);
    assert.equal(r.find(x=>x.label==="AA Index")?.value,"58 (v5.1.1)");
    assert.ok(!r.some(x=>x.label==="AA Coding Agent"));
    const unknown=autoRouterDiagnosticRows({...base,driverKind:"antigravity",selection:{instanceId:"agy",model:"unknown"}},false);
    assert.ok(!unknown.some(x=>x.label.startsWith("AA ")));
  });
});
