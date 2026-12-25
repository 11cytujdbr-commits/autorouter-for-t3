import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { previewAutoRouterRules, AUTOROUTER_RULE_EXAMPLES } from "./autoRouterRulePreview.ts";
import { resolveAutoRouterDecision, type AutoRouterCatalogProvider } from "./autoRouter.ts";

const providers: AutoRouterCatalogProvider[] = [{
  instanceId: "test-provider", driverKind: "test", displayName: "Mock",
  enabled: true, installed: true, status: "ready", isAvailable: true, authStatus: "authenticated",
  models: [
    {slug: "model-mini", name: "Model Mini"},
    {slug: "model-sonnet", name: "Model Sonnet"},
    {slug: "model-opus", name: "Model Opus"},
  ],
}];
const currentSelection = {instanceId:"test-provider",model:"model-mini"};
const input = {providers,currentSelection,config:{},locale:"en" as const};
describe("Rule preview without dispatch", () => {
  for (const locale of ["ru","en"] as const) {
    it(`uses the real new-chat resolver for each ${locale} example`, () => {
      const results = previewAutoRouterRules({...input,locale});
      assert.deepEqual(results.map(r=>r.prompt), AUTOROUTER_RULE_EXAMPLES[locale]);
      assert.deepEqual(results.map(r=>r.decision.tier), ["simple","medium","complex"]);
      for (const {prompt,decision} of results) assert.deepEqual(decision,resolveAutoRouterDecision({
        ...input,prompt,enabled:true,hasExistingContext:false,messageCount:0,
      }));
    });
  }
  it("applies explicit tier overrides and keyword rules without mutating input", () => {
    const changed = {...input,config:{simpleSlot:{instanceId:"test-provider",model:"model-sonnet"},complexKeywords:["SQLite".toLowerCase()]}};
    const before = JSON.stringify(changed);
    const results = previewAutoRouterRules(changed);
    assert.equal(results[0]?.decision.selection.model,"model-sonnet");
    assert.equal(results[1]?.decision.tier,"complex");
    assert.equal(JSON.stringify(changed),before);
  });
  it("reports excluded and missing catalogs without inventing a usable model", () => {
    const results = previewAutoRouterRules({...input,providers:[]});
    assert.ok(results.every(r=>r.decision.providerUnavailable));
    const excluded = previewAutoRouterRules({...input,config:{excludedKeywords:["model"]}});
    assert.ok(excluded.every(r=>r.decision.providerUnavailable));
  });
  it("retains real confirmation rules in the preview", () => {
    assert.equal(previewAutoRouterRules(input)[2]?.decision.requiresApproval,true);
    assert.equal(previewAutoRouterRules({...input,config:{askBeforeAstra:false}})[2]?.decision.requiresApproval,false);
  });
});
