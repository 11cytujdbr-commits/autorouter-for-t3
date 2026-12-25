import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ServerProvider, ServerProviderUsageLimits, ServerProviderUsageWindow, UsageLimitSourceSnapshots } from "@t3tools/contracts";
import { autoRouterQuotaNotice } from "./autoRouterQuota.ts";

const now = Date.parse("2026-12-24T23:30:00Z");
const baseWindow: ServerProviderUsageWindow = {
  id: "primary", label: "Session", kind: "session", usedPercent: 100,
  resetsAt: "2026-12-25T02:00:00Z",
};
const limits = (overrides: Partial<ServerProviderUsageLimits> = {}): ServerProviderUsageLimits => ({
  checkedAt: "2026-12-24T23:25:00Z", windows: [baseWindow], ...overrides
});
const fake = (id: string, usageLimits = limits(), driver = "codex") => ({
  instanceId: id, driver, enabled: true, installed: true, status: "ready",
  version: null, models: [], auth: { status: "authenticated" },
  checkedAt: "2026-12-24T23:25:00Z", skills: [], slashCommands: [], usageLimits,
}) as unknown as ServerProvider;
const selected = { instanceId: "codex-a", model: "gpt-6.2-astra" };
const notice = (providers: ServerProvider[], selection = selected, at = now, sources: UsageLimitSourceSnapshots = []) =>
  autoRouterQuotaNotice(selection, providers, sources, at, false);
describe("AutoRouter passive quota notice", () => {
  it("uses only the exact proposed provider and shows its reported reset", () => {
    assert.equal(notice([fake("codex-a"), fake("codex-b", limits({windows: [{...baseWindow, usedPercent: 2}]}))]), "Last reported: quota exhausted · Session · Resets in 2h 30m");
    assert.equal(notice([fake("codex-a")], {...selected, instanceId:"codex-b"}), null);
  });
  it("never rounds a non-exhausted window to zero", () => {
    assert.equal(notice([fake("codex-a", limits({windows: [{...baseWindow, usedPercent: 99.9}]}))]), null);
  });
  it("does not warn for an expired, missing, or invalid reset", () => {
    for (const resetsAt of ["2026-12-24T23:29:00Z", undefined, "invalid"]) {
      const w = {...baseWindow, ...(resetsAt ? {resetsAt} : {})};
      if (!resetsAt) delete w.resetsAt;
      assert.equal(notice([fake("codex-a", limits({windows: [w]}))]), null);
    }
  });
  it("suppresses stale and failed snapshots, including missing permission", () => {
    for (const overrides of [
      {checkedAt: "2026-12-24T22:59:00Z"},
      {checkedAt: "2026-12-24T23:31:00Z"},
      {checkedAt: "invalid"},
      {unavailable: {reason: "probeFailed" as const}},
      {needsUsageAccess: true as const},
    ]) assert.equal(notice([fake("codex-a", limits(overrides))]), null);
  });
  it("uses native per-model window filtering", () => {
    const p = fake("codex-a", limits({windows:[{...baseWindow, modelIds:["gpt-6.2-sol"]}]}));
    assert.equal(notice([p]), null);
    assert.ok(notice([p], {...selected, model:"gpt-6.2-sol"}));
  });
  it("does not turn a different account's data into a warning", () => {
    assert.equal(notice([fake("codex-b")]), null);
  });
  it("follows native OpenCode Go window scope", () => {
    const p = fake("codex-a", limits({windows:[{...baseWindow, id:"go_session"}]}), "opencode");
    assert.equal(notice([p], {...selected,model:"openai/gpt-6.2-astra"}), null);
    assert.ok(notice([p], {...selected,model:"opencode-go/model-a"}));
  });
  it("does not infer an unknown Antigravity model's pool", () => {
    const p = fake("codex-a", limits({windows:[{...baseWindow,id:"gemini-session"}]}), "antigravity");
    assert.equal(notice([p], {...selected,model:"unknown"}), null);
    assert.equal(notice([p], {...selected,model:"claude-example"}), null);
    assert.ok(notice([p], {...selected,model:"gemini-example"}));
  });
  it("does not treat a Codex credits balance as exhausted plan quota", () => {
    const p = fake("codex-a", limits({windows:[{...baseWindow,usedPercent:20},{...baseWindow,id:"individual"}]}));
    assert.equal(notice([p]), null);
  });
  it("uses the last reported wording in Russian", () => {
    assert.match(autoRouterQuotaNotice(selected,[fake("codex-a")],[],now,true) ?? "", /По последним данным: лимит исчерпан/);
  });
});
