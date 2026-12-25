import { useEffect, useMemo, useState } from "react";
import type { AutoRouterTier } from "./autoRouter";

type Tier = Exclude<AutoRouterTier, "followup">;
type Props = {
  draft: string;
  recentTurns: readonly { readonly text: string }[];
  ruleTier: AutoRouterTier;
  ru: boolean;
};

const labels = {
  ru: { simple: "лёгкая", medium: "средняя", complex: "сложная" },
  en: { simple: "simple", medium: "medium", complex: "complex" },
} as const;

// Presentation only. This component never receives a send, routing or settings callback.
export function AutoRouterLearnedPreview({ draft, recentTurns, ruleTier, ru }: Props) {
  const prior = recentTurns.at(-2)?.text.slice(0, 512) ?? "";
  const latest = recentTurns.at(-1)?.text.slice(0, 512) ?? "";
  // Results carry only an identity token and classification, never draft or history text.
  const input = useMemo(() => Symbol(), [draft, prior, latest]);
  const [result, setResult] = useState<{ input: symbol; tier: Tier } | null>(null);

  useEffect(() => {
    if (!draft.trim()) return;
    let timer: number | undefined;
    let generation = 0;
    let complete = false;
    function schedule() {
      window.clearTimeout(timer);
      const gen = ++generation;
      if (complete || document.hidden) return;
      timer = window.setTimeout(async () => {
        if (gen !== generation || document.hidden) return;
        try {
          const { inferAutoRouterLearnedV3 } = await import("./autoRouterLearnedV3");
          if (gen !== generation || document.hidden) return;
          const { label: tier } = inferAutoRouterLearnedV3(draft, [prior, latest].filter(Boolean));
          complete = true;
          setResult({ input, tier });
        } catch {
          // A missing model chunk must not interrupt typing or sending.
        }
      }, 300);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      ++generation;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [input, draft, prior, latest]);

  if (!result || result.input !== input) return null;
  const tier = labels[ru ? "ru" : "en"][result.tier];
  const comparison = ruleTier === "followup"
      ? (ru ? "правила: продолжение" : "rules: follow-up")
      : ruleTier === result.tier
        ? (ru ? "совпадает" : "matches rules")
        : (ru ? "расходится" : "differs from rules");
  const description = ru
    ? "Локальная оценка V3. Не влияет на отправку или выбор модели."
    : "Local V3 estimate. It does not affect sending or model selection.";
  return (
    <span data-chat-autorouter-learned-preview="true" className="min-w-0 [overflow-wrap:anywhere]" title={description}>
      {ru ? "V3 (тест)" : "V3 (test)"}: {tier} · {comparison}
    </span>
  );
}
