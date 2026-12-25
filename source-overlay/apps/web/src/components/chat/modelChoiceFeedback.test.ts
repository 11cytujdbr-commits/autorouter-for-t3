import assert from "node:assert/strict";
import { test } from "node:test";
import { FEEDBACK_KEY, FEEDBACK_VERSION, clearModelFeedback, readModelFeedback, recordModelFeedback } from "./modelChoiceFeedback.ts";
function store() {
  const values = new Map<string,string>();
  return { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k,v); }, removeItem: (k: string) => { values.delete(k); } };
}
test("aggregates votes, normalizes known slugs and never saves custom personal names", () => {
  const s = store();
  for (let i=0;i<2;i++) recordModelFeedback(s,"openai/gpt-6.3-astra","codex","fit");
  recordModelFeedback(s,"private-user/my-workspace","private-server-xyz","simpler");
  recordModelFeedback(s,"unknown@example.test","opencode","stronger");
  assert.deepEqual(readModelFeedback(s).counts, [
    { model: "gpt-6.3-astra", provider: "codex", rating: "fit", count: 2 },
    { model: "other", provider: "other", rating: "simpler", count: 1 },
    { model: "other", provider: "opencode", rating: "stronger", count: 1 },
  ]);
  assert.doesNotMatch(s.getItem(FEEDBACK_KEY)!, /private|workspace|unknown@/);
});
test("harden export against corrupted storage; cap totals and ignore unrelated keys", () => {
  const s = store(); s.setItem("other-key","unchanged"); s.setItem(FEEDBACK_KEY,"not-json");
  assert.deepEqual(readModelFeedback(s).counts,[]);
  s.setItem(FEEDBACK_KEY, JSON.stringify({ version: FEEDBACK_VERSION, secret: "hidden", counts:[
    { model:"old secret", provider:"private", rating:"fit", count: 2_000_000, threadId:"hidden" },
    { model:"x",provider:"y",rating:"unexpected",count:3 }] }));
  assert.deepEqual(readModelFeedback(s),{ version:FEEDBACK_VERSION, counts:[{model:"other",provider:"other",rating:"fit",count:1_000_000}]});
  clearModelFeedback(s); assert.equal(s.getItem(FEEDBACK_KEY),null); assert.equal(s.getItem("other-key"),"unchanged");
});
