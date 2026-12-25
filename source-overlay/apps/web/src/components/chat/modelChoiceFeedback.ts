// Only allowlisted buckets reach disk or a manual export. Custom aliases may contain private data.
export const FEEDBACK_KEY = "t3.autorouter.model-feedback.beta1";
export const FEEDBACK_VERSION = "0.1-beta.1";
export const choices = ["fit", "simpler", "stronger"] as const;
export type Vote = (typeof choices)[number];
const models = ["gpt-6-luna", "gpt-5.6-luna", "gpt-6.2-sol", "gpt-6.2-astra", "gpt-6.3-astra", "gpt-6.3-astra-fast", "gemini-helium", "gemini-4-hydrogen", "other"] as const;
const providers = ["codex", "opencode", "antigravity", "other"] as const;
type Bucket = { model: string; provider: string; rating: Vote; count: number };
type Report = { version: string; counts: Bucket[] };
type FeedbackStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const limit = 1_000_000;
const empty = (): Report => ({ version: FEEDBACK_VERSION, counts: [] });
function bucket(value: string, set: readonly string[]) {
  const clean = value.toLowerCase();
  return set.includes(clean) ? clean : "other";
}
function modelBucket(raw: string) {
  return bucket(raw.replace(/^(openai|google|opencode)\//i, ""), models);
}
function add(report: Report, model: string, provider: string, rating: Vote, count: number) {
  const prev = report.counts.find(x => x.model === model && x.provider === provider && x.rating === rating);
  if (prev) prev.count = Math.min(limit, prev.count + count);
  else report.counts.push({ model, provider, rating, count: Math.min(count, limit) });
}
export function readModelFeedback(store: FeedbackStore): Report {
  const raw = store.getItem(FEEDBACK_KEY);
  const out = empty();
  if (!raw || raw.length > 32_000) return out;
  let parsed;
  try { parsed = JSON.parse(raw); } catch { return out; }
  if (parsed?.version !== FEEDBACK_VERSION || !Array.isArray(parsed.counts)) return out;
  for (const x of parsed.counts.slice(0, models.length * providers.length * choices.length)) {
    if (!x || typeof x.model !== "string" || typeof x.provider !== "string" ||
        !choices.includes(x.rating) || !Number.isSafeInteger(x.count) || x.count <= 0) continue;
    add(out, modelBucket(x.model), bucket(x.provider, providers), x.rating, x.count);
  }
  return out;
}
export function recordModelFeedback(store: FeedbackStore, model: string, provider: string, rating: Vote) {
  if (!choices.includes(rating)) throw new Error("Unexpected rating");
  const report = readModelFeedback(store);
  add(report, modelBucket(model), bucket(provider, providers), rating, 1);
  store.setItem(FEEDBACK_KEY, JSON.stringify(report));
}
export function clearModelFeedback(store: FeedbackStore) { store.removeItem(FEEDBACK_KEY); }
