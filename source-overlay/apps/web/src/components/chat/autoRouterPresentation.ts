import type { AutoRouterDecision, ConfiguredSlotIssue } from "./autoRouter.ts";
import { benchmarkForModel, agentBenchmarkForModel } from "./autoRouterEconomics.ts";

const ruSlotIssue: Record<ConfiguredSlotIssue, string> = {
  "provider missing": "провайдер отсутствует",
  "model missing": "модель отсутствует",
  "provider unavailable": "провайдер недоступен",
  "provider locked": "другой провайдер закреплён в чате",
  "sub-provider unavailable": "источник модели недоступен",
  "model excluded": "модель исключена правилами",
};

export function localizeConfiguredSlotIssue(issue: ConfiguredSlotIssue, isRu: boolean): string {
  return isRu ? ruSlotIssue[issue] : issue;
}

export function disambiguateCatalogLabel<T>(
  item: T, items: readonly T[], name: (item: T) => string, id: (item: T) => string,
): string {
  const label = name(item);
  return items.some((other) => id(other) !== id(item) && name(other) === label)
    ? `${label} [${id(item)}]` : label;
}

type PresentationDecision = Pick<AutoRouterDecision,
  "shortLabel" | "reason" | "selection" | "requiresApproval" | "approvalOptions" |
  "approvalTitle" | "suggestUltra" | "keptCurrent" | "providerUnavailable">;

// Presentation only. Never change selection, routing thresholds, or effort.
export function compactAutoRouterModelLabel(label: string): string {
  return label.replace(/^GPT[- ](?=\d)/i, "").replace(/^(\d+(?:\.\d+)?)-(?=[A-Za-z])/, "$1 ");
}

const ruReason: Record<string, string> = {
  "literal text operation": "операция над текстом",
  "reconcile changes": "согласование изменений",
  "recover safely": "восстановление без потери данных",
  "architecture": "архитектура",
  "distributed system": "распределённая система",
  "migration": "миграция",
  "language rewrite": "переписывание на другом языке",
  "concurrency / memory": "параллельность / память",
  "security": "безопасность",
  "deep debugging": "глубокая отладка",
  "major refactor": "крупный рефакторинг",
  "algorithms / proofs": "алгоритмы / доказательства",
  "debugging": "отладка",
  "performance": "производительность",
  "refactor / tests": "рефакторинг / тесты",
  "coding": "программирование",
  "comparison": "сравнение",
  "setup": "настройка",
  "code review": "проверка кода",
  "engineering": "инженерия",
  "short follow-up": "короткое продолжение",
  "empty prompt - keeping model": "пустой запрос — сохраняем модель",
  "custom rule": "пользовательское правило",
  "quick math": "простой расчёт",
  "quick edit": "быстрая правка",
  "translation": "перевод",
  "short prompt": "короткий запрос",
  "quick lookup": "простой вопрос",
  "explanation": "объяснение",
  "short explanation": "краткое объяснение",
  "simple task": "лёгкая задача",
  "medium task": "средняя задача",
  "economy profile": "экономный профиль (оценка)",
  "complex task": "сложная задача",
  "related task": "связь с предыдущей темой",
  "uncertain topic": "неоднозначная тема",
  "manual mode": "ручной режим",
  "boost reply": "усиление ответа",
  "No safe follow-up model available": "нет доступной модели для продолжения",
  "No simple-tier model available": "нет доступной лёгкой модели",
  "No medium-tier model available": "нет доступной средней модели",
  "No complex-tier model available": "нет доступной сложной модели",
};

export function localizeAutoRouterReason(reason: string, isRu: boolean): string {
  if (!isRu) return reason;
  return reason.split(" · ").map((part) => {
    if (part === "V3: bounded operation") return "V3: одна простая операция";
    if (part === "V3: continuing earlier work") return "V3: продолжение сложной задачи";
    if (part === "V3: current work requirements") return "V3: сложная задача в текущем чате";
    if (part === "V3: higher effort") return "V3: задаче нужен более сильный режим";
    if (part.startsWith("configured model: ")) {
      const issue = part.slice("configured model: ".length);
      if (Object.hasOwn(ruSlotIssue, issue)) return "Заданная модель: " + ruSlotIssue[issue as ConfiguredSlotIssue];
    }
    const long = part.match(/^long thread \((\d+)\)$/);
    if (long) return `длинный чат (${long[1]})`;
    return Object.hasOwn(ruReason, part) ? ruReason[part]! : part;
  }).join(" · ");
}

export function formatAutoRouterApprovalTitle(decision: Pick<AutoRouterDecision, "approvalTitle" | "suggestUltra">, isRu: boolean): string {
  if (!isRu) return decision.approvalTitle ??
    (decision.suggestUltra ? "Very complex prompt - which model should run?" : "Complex prompt - confirm model");
  const title = decision.approvalTitle ?? "";
  if (/[\u0400-\u04FF]/u.test(title)) return title;
  if (title.startsWith("Retry")) return "Повторить запрос в текущем чате?";
  if (title.startsWith("Boost")) return "Усиление ответа — выбери модель";
  if (title.startsWith("Higher complexity")) return "Повышенная сложность — выбери уровень";
  if (decision.suggestUltra || title.startsWith("Very complex")) return "Очень сложный запрос — выбери модель";
  return "Сложный запрос — подтверди модель";
}

export function formatAutoRouterDisplayDetail(decision: PresentationDecision, isRu: boolean): string {
  const parts = [
    decision.shortLabel,
    decision.selection.instanceId,
    localizeAutoRouterReason(decision.reason, isRu),
  ];
  if (decision.providerUnavailable) parts.push(isRu ? "Провайдер недоступен" : "Provider unavailable");
  if (decision.keptCurrent) parts.push(isRu ? "Текущая модель сохранена" : "Current model kept");
  if (decision.requiresApproval) {
    parts.push(isRu ? "Требуется подтверждение" : "Confirmation required");
    if (decision.approvalOptions.some((o) => o.id === "astra-ultra")) {
      parts.push(isRu ? "Доступно Ultra/Max" : "Ultra/Max available");
    }
    if (decision.approvalOptions.some((o) => o.id === "helium-extra")) {
      parts.push(isRu ? "Доступно Extra" : "Extra available");
    }
  }
  return parts.filter(Boolean).join(" · ");
}


export function formatQuotaResetCountdown(resetsAt: string | null | undefined, now: number, isRu: boolean): string {
  const target = resetsAt ? Date.parse(resetsAt) : NaN;
  if (!Number.isFinite(target) || !Number.isFinite(now)) {
    return isRu ? "Время сброса не указано" : "Reset time not provided";
  }
  const ms = target - now;
  if (ms <= 0) return isRu ? "Срок прошёл · ждём обновления" : "Reset due · waiting for update";
  if (ms < 60_000) return isRu ? "Сброс менее чем через 1 мин" : "Resets in less than 1 min";
  const total = Math.ceil(ms / 60_000);
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  const parts = [
    d > 0 ? `${d}${isRu ? "д" : "d"}` : "",
    h > 0 ? `${h}${isRu ? "ч" : "h"}` : "",
    m > 0 ? `${m}${isRu ? "м" : "m"}` : "",
  ].filter(Boolean);
  return (isRu ? "Сброс через " : "Resets in ") + parts.join(" ");
}


export interface QuotaPanelTarget<T extends string> {
  readonly providerInstanceId: T;
  readonly model: string | null;
}

export function selectQuotaPanelTarget<T extends string>(
  defaultInstance: T | null,
  defaultModel: string | null,
  explicit?: QuotaPanelTarget<T>,
): QuotaPanelTarget<T> | null {
  return explicit ?? (defaultInstance === null ? null : { providerInstanceId: defaultInstance, model: defaultModel });
}


type RouteDiagnosticDecision = Pick<AutoRouterDecision,
  "tier" | "intent" | "shortLabel" | "reason" | "selection" | "effort" |
  "requiresApproval" | "keptCurrent" | "usedFallback" | "providerUnavailable"> & Partial<Pick<AutoRouterDecision,"driverKind">>;

const tierLabels = {
  simple: ["Лёгкая", "Light"],
  medium: ["Средняя", "Medium"],
  complex: ["Сложная", "Complex"],
  followup: ["Продолжение", "Follow-up"],
} as const;

const intentLabels = {
  followup: ["Продолжение", "Follow-up"],
  lookup: ["Быстрый вопрос", "Quick lookup"],
  learning: ["Обучение", "Learning"],
  "quick-edit": ["Правка", "Quick edit"],
  compare: ["Сравнение", "Comparison"],
  build: ["Реализация", "Implementation"],
  debug: ["Отладка", "Debugging"],
  design: ["Проектирование", "Design"],
  audit: ["Проверка", "Audit"],
  general: ["Общий запрос", "General"],
} as const;

// This exposes only the local routing decision, never the prompt or chat history.
export function autoRouterDiagnosticRows(decision: RouteDiagnosticDecision, isRu: boolean) {
  const language = isRu ? 0 : 1;
  const pair = (ru: string, en: string) => isRu ? ru : en;
  const status = decision.providerUnavailable
    ? pair("Нет подходящей доступной модели", "No eligible model available")
    : decision.keptCurrent
      ? pair("Текущая модель сохранена", "Current model kept")
      : decision.usedFallback
        ? pair("Выбран резервный вариант", "Fallback selected")
        : pair("Подобрана модель", "Model selected");
  return [
    { label: pair("Сложность", "Complexity"), value: tierLabels[decision.tier][language] },
    { label: pair("Тип задачи", "Task type"), value: intentLabels[decision.intent][language] },
    { label: pair("Модель", "Model"), value: decision.shortLabel },
    ...(() => {
      const benchmark=benchmarkForModel(decision.driverKind,decision.selection.model,decision.effort);
      const agent=agentBenchmarkForModel(decision.driverKind,decision.selection.model,decision.effort);
      return [
        ...(benchmark ? [{label:pair("Индекс AA","AA Index"),value:`${benchmark.quality} (v5.1.1)`}] : []),
        ...(agent ? [{label:pair("AA кодинг-агент","AA Coding Agent"),value:`${agent.codingAgentIndex} (v2.1)`}] : []),
      ];
    })(),
    { label: pair("Провайдер", "Provider"), value: decision.selection.instanceId },
    { label: pair("Усилие", "Effort"), value: decision.effort ?? pair("Не задано / по умолчанию", "Not set / default") },
    { label: pair("Причина", "Reason"), value: localizeAutoRouterReason(decision.reason, isRu) },
    { label: pair("Решение", "Decision"), value: status },
    { label: pair("Подтверждение", "Confirmation"), value: decision.requiresApproval ? pair("Нужно", "Required") : pair("Не требуется", "Not required") },
  ];
}
