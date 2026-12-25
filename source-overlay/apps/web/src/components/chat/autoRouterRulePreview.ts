import {
  resolveAutoRouterDecision,
  type AutoRouterCatalogProvider,
  type AutoRouterCurrentSelection,
  type AutoRouterDecision,
  type AutoRouterUserConfig,
} from "./autoRouter.ts";

export const AUTOROUTER_RULE_EXAMPLES = {
  ru: [
    "18 × 7",
    "Сравни SQLite и PostgreSQL для локального десктоп-приложения",
    "Спроектируй архитектуру распределённого сервиса с шардированием и отказоустойчивостью",
  ],
  en: [
    "18 × 7",
    "Compare SQLite and PostgreSQL for a local desktop application",
    "Design a distributed caching architecture with sharding and consensus failover",
  ],
} as const;

/** Runs the same pure router against independent new-chat examples, without dispatch or storage. */
export function previewAutoRouterRules(input: {
  providers: readonly AutoRouterCatalogProvider[];
  currentSelection: AutoRouterCurrentSelection;
  config: AutoRouterUserConfig;
  locale: "ru" | "en";
}): ReadonlyArray<{prompt: string; decision: AutoRouterDecision}> {
  return AUTOROUTER_RULE_EXAMPLES[input.locale].map((prompt) => ({
    prompt,
    decision: resolveAutoRouterDecision({
      providers: input.providers,
      currentSelection: input.currentSelection,
      config: input.config,
      prompt,
      enabled: true,
      hasExistingContext: false,
      messageCount: 0,
    }),
  }));
}
