import type { ServerProvider, UsageLimitSourceSnapshots } from "@t3tools/contracts";
import { exhaustedUsageWindow, instanceHubs } from "@t3tools/shared/usageLimits";
import type { AutoRouterSelection } from "./autoRouter.ts";
import { formatQuotaResetCountdown } from "./autoRouterPresentation.ts";

const MAX_SNAPSHOT_AGE = 30 * 60_000;

/** Passive notice only. Never change selection, consume credits, or query providers. */
export function autoRouterQuotaNotice(
  selection: Pick<AutoRouterSelection, "instanceId" | "model">,
  providers: readonly ServerProvider[],
  sources: UsageLimitSourceSnapshots,
  now: number,
  isRu: boolean,
): string | null {
  const provider = providers.find((p) => p.instanceId === selection.instanceId);
  const limits = provider?.usageLimits;
  if (!provider?.enabled || !selection.model || !limits || limits.unavailable ||
      limits.needsUsageAccess || instanceHubs(provider, sources).length > 0) return null;
  const checkedAt = Date.parse(limits.checkedAt);
  if (!Number.isFinite(now) || !Number.isFinite(checkedAt) ||
      checkedAt > now || now - checkedAt > MAX_SNAPSHOT_AGE) return null;

  // Use T3's model/provider-specific window logic, not the aggregate usage popup.
  const window = exhaustedUsageWindow(provider, now, selection.model);
  if (!window || window.usedPercent !== 100 || !window.resetsAt) return null;
  const reset = Date.parse(window.resetsAt);
  if (!Number.isFinite(reset) || reset <= now) return null;
  // A native Antigravity pool without a known family cannot prove this model's quota.
  if (provider.driver === "antigravity" && /^(gemini|3p)-/.test(window.id) &&
      !window.modelIds?.includes(selection.model)) {
    const slug = provider.models.find((m) => m.aliases?.includes(selection.model))?.slug ?? selection.model;
    if (!/^(gemini|claude|gpt)-/.test(slug)) return null;
  }
  const status = isRu ? "По последним данным: лимит исчерпан" : "Last reported: quota exhausted";
  return `${status} · ${window.label} · ${formatQuotaResetCountdown(window.resetsAt, now, isRu)}`;
}
