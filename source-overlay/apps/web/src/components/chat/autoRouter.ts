import { guardedBetaClassification, type BetaReceipt } from "./autoRouterBeta.ts";
import { classifyOperationFrame } from "./autoRouterIntentFrame.ts";
import { chooseEconomicGpt, chooseEconomicGemini } from "./autoRouterEconomics.ts";

export type AutoRouterTier = "simple" | "medium" | "complex" | "followup";
export type AutoRouterEffort = "low" | "medium" | "high";
export type AutoRouterApprovedEffort = AutoRouterEffort | "extra" | "ultra" | "max";
export type AutoRouterIntent =
  | "followup"
  | "lookup"
  | "learning"
  | "quick-edit"
  | "compare"
  | "build"
  | "debug"
  | "design"
  | "audit"
  | "general";

export interface AutoRouterOptionChoice {
  readonly id: string;
  readonly label: string;
  readonly isDefault?: boolean | undefined;
}

export interface AutoRouterOptionDescriptor {
  readonly id: string;
  readonly type: "select" | "boolean";
  readonly label?: string | undefined;
  readonly role?: "reasoning" | "mode" | undefined;
  readonly options?: ReadonlyArray<AutoRouterOptionChoice> | undefined;
  readonly currentValue?: string | boolean | undefined;
}

export interface AutoRouterCatalogModel {
  readonly slug: string;
  readonly name: string;
  readonly shortName?: string | undefined;
  readonly subProvider?: string | undefined;
  readonly aliases?: ReadonlyArray<string> | undefined;
  readonly isCustom?: boolean | undefined;
  readonly capabilities?:
    | {
        readonly optionDescriptors?: ReadonlyArray<AutoRouterOptionDescriptor> | undefined;
      }
    | null
    | undefined;
}

export interface AutoRouterSubProvider {
  readonly name: string;
  readonly unavailableReason?: string | undefined;
}

export interface AutoRouterCatalogProvider {
  readonly instanceId: string;
  readonly driverKind: string;
  readonly displayName: string;
  readonly enabled: boolean;
  readonly installed: boolean;
  readonly status: string;
  readonly isAvailable: boolean;
  readonly models: ReadonlyArray<AutoRouterCatalogModel>;
  readonly authStatus?: string | undefined;
  readonly authLabel?: string | undefined;
  readonly hasCustomEndpoint?: boolean | undefined;
  readonly subProviders?: ReadonlyArray<AutoRouterSubProvider> | undefined;
}

export interface AutoRouterOptionSelection {
  readonly id: string;
  readonly value: string | boolean;
}

export interface AutoRouterSelection {
  readonly instanceId: string;
  readonly model: string;
  readonly options?: ReadonlyArray<AutoRouterOptionSelection> | undefined;
}

export interface AutoRouterCurrentSelection extends AutoRouterSelection {
  readonly driverKind?: string | undefined;
}

export interface AutoRouterSlotTarget {
  readonly instanceId: string;
  readonly model: string;
}

export interface AutoRouterUserConfig {
  readonly learnedRoutingBeta?: boolean | undefined;
  readonly economicProfile?: boolean | undefined;
  readonly simpleSlot?: AutoRouterSlotTarget | null | undefined;
  readonly mediumSlot?: AutoRouterSlotTarget | null | undefined;
  readonly complexSlot?: AutoRouterSlotTarget | null | undefined;
  readonly fallbackSlot?: AutoRouterSlotTarget | null | undefined;
  readonly excludedKeywords?: ReadonlyArray<string> | undefined;
  readonly askBeforeHeliumExtra?: boolean | undefined;
  readonly askBeforeAstra?: boolean | undefined;
  readonly simpleKeywords?: ReadonlyArray<string> | undefined;
  readonly mediumKeywords?: ReadonlyArray<string> | undefined;
  readonly complexKeywords?: ReadonlyArray<string> | undefined;
}

export interface AutoRouterInput {
  readonly betaReceipt?: BetaReceipt | undefined;
  readonly recentTurns?: readonly TopicTurn[];
  readonly prompt: string;
  readonly providers: ReadonlyArray<AutoRouterCatalogProvider>;
  readonly currentSelection: AutoRouterCurrentSelection;
  readonly lastUsedSelection?: AutoRouterCurrentSelection | null | undefined;
  readonly hasExistingContext: boolean;
  readonly messageCount?: number | undefined;
  readonly attachmentCount?: number | undefined;
  readonly lockedProvider?: string | null | undefined;
  readonly enabled: boolean;
  readonly config?: AutoRouterUserConfig | undefined;
}

export interface AutoRouterApprovalOption {
  readonly id:
    | "boost"
    | "astra-ultra"
    | "astra-high"
    | "helium-extra"
    | "helium-high"
    | "fallback-medium";
  readonly label: string;
  readonly effort: AutoRouterApprovedEffort | null;
  readonly driverKind: string;
  readonly selection: AutoRouterSelection;
  readonly isRecommended: boolean;
}

export interface AutoRouterClassification {
  readonly tier: AutoRouterTier;
  readonly intent: AutoRouterIntent;
  readonly score: number;
  readonly suggestUltra: boolean;
  readonly preferredEffort: AutoRouterEffort | null;
  readonly reason: string;
  readonly topics: ReadonlyArray<string>;
  readonly signals: ReadonlyArray<string>;
}

export interface AutoRouterDecision {
  readonly enabled: boolean;
  readonly tier: AutoRouterTier;
  readonly intent: AutoRouterIntent;
  readonly score: number;
  readonly suggestUltra: boolean;
  readonly requiresApproval: boolean;
  readonly approvalTitle?: string | undefined;
  readonly approvalOptions: ReadonlyArray<AutoRouterApprovalOption>;
  readonly reason: string;
  readonly topics: ReadonlyArray<string>;
  readonly label: string;
  readonly shortLabel: string;
  readonly effort: AutoRouterEffort | null;
  readonly driverKind: string | null;
  readonly selection: AutoRouterSelection;
  readonly changedSelection: boolean;
  readonly usedFallback: boolean;
  readonly keptCurrent: boolean;
  readonly providerUnavailable: boolean;
  readonly blockedReason?: string | undefined;
  readonly matchedModel?: AutoRouterCatalogModel | undefined;
}

const OFFICIAL_GEMINI_DRIVERS = new Set(["antigravity", "gemini", "google"]);
const OFFICIAL_OPENAI_DRIVERS = new Set(["codex", "openai"]);
const REASONING_OPTION_IDS = new Set([
  "reasoningEffort",
  "reasoning_effort",
  "effort",
  "variant",
  "thought_level",
]);
const MANUAL_ONLY_EFFORTS = new Set([
  "ultra",
  "max",
  "maximum",
  "extra",
  "xhigh",
  "extra high",
  "extra-high",
  "extra_high",
]);

const FOLLOWUP_PATTERNS: ReadonlyArray<RegExp> = [
  /^(?:почему|зачем|а\s+почему|и\s+почему|как\s+так|откуда|куда|когда)\??$/iu,
  /^(?:продолжай|продолжи|дальше|далее|ещё|еще|подробнее|детальнее|поясни|объясни|объясни\s+проще|раскрой|углуби|уточни|конкретнее)\.?$/iu,
  /^(?:и\s+что|а\s+дальше|что\s+дальше|а\s+потом|а\s+второй|а\s+первый|а\s+если|тогда\s+что)\??$/iu,
  /^(?:да|нет|ок|окей|хорошо|ладно|понятно|ясно|согласен|верно|отлично|супер|спасибо|благодарю)[!.?]*$/iu,
  /^(?:примени|исправь|переделай|укороти|сократи|перепиши\s+короче|покажи\s+код|покажи\s+пример|сделай\s+так|давай|го|погнали)[!.?]*$/iu,
  /^(?:why|how\s+come|continue|go\s+on|keep\s+going|more|elaborate|explain|explain\s+simpler|details|next|and|so|what\s+next|what\s+now)\??$/i,
  /^(?:yes|no|yep|nope|ok|okay|sure|got\s+it|thanks|thank\s+you|nice|cool|apply\s+it|fix\s+it|do\s+it|show\s+code|shorter)[!.?]*$/i,
];

interface WeightedPattern {
  readonly re: RegExp;
  readonly weight: number;
  readonly tag: string;
  readonly topic?: string;
}

const LEARNING_PATTERNS: ReadonlyArray<RegExp> = [
  /^(?:что\s+такое|кто\s+такой|кто\s+такая|что\s+значит|что\s+означает|определени\p{L}*|расшифруй|расшифровка)(?![\p{L}\p{N}_])/iu,
  /^(?:объясни|поясни|расскажи)(?:\s+мне)?\s+(?:на\s+пальцах|простыми\s+словами|как\s+новичку|по[- ]простому|кратко|в\s+двух\s+словах|суть|что\s+такое|как\s+работает|разницу)/iu,
  /^(?:в\s+ч[её]м\s+разница|чем\s+отличается|как\s+устроен\p{L}*|зачем\s+нужн\p{L}*)/iu,
  /^(?:what\s+is(?:\s+a|\s+an|\s+the)?|who\s+is|define|meaning\s+of|what\s+does\s+.+\s+mean|explain\s+(?:simply|briefly|like\s+i'?m|how\s+.+\s+works)|eli5|difference\s+between)\b/i,
];

const SIMPLIFY_MODIFIER_RE =
  /(?:на\s+пальцах|простыми\s+словами|как\s+новичку|кратко|в\s+двух\s+словах|коротко|без\s+воды|по[- ]простому|eli5|briefly|in\s+short|tl;?dr)/iu;

const QUICK_EDIT_RE =
  /(?:исправь\s+(?:опечатк|орфографи|пунктуац)|переименуй\s+(?:переменн|функци|файл|ключ|поле)|удали\s+(?:лишн\p{L}*\s+импорт|неиспользуем\p{L}*\s+импорт|комментар|строк)|поменяй\s+(?:цвет|текст|подпись|название)|\bfix\s+(?:a\s+|the\s+)?typo\b|\brename\s+(?:variable|function|field|key|file)\b|\bremove\s+unused\s+import\b|\badd\s+a?\s*comment\b|\bchange\s+(?:color|label|text|string)\b|\bformat\s+json\b)/iu;

const INTENSITY_ULTRA_RE =
  /(?:очень\s+сложн|максимальн\p{L}*\s+(?:глубок|подробн|над[её]жн|точн)|без\s+даунтайм|с\s+нуля\s+полностью|для\s+продакшн\p{L}*|критичн\p{L}*\s+(?:баг|ошибк|задач|систем)|ультра|\bultra\b|zero[\s-]downtime|production[\s-]ready|deep\s+dive|exhaustive|thorough(?:ly)?\s+(?:design|audit|analysis|review)|critical\s+(?:production|bug|incident))/iu;

const TRANSLATE_RE = /^(?:переведи|как\s+сказать\s+на|translate)(?![\p{L}\p{N}_])/iu;
const GREETING_RE =
  /^(?:привет|здравствуй|хай|добрый\s+(?:день|вечер|утро)|hello|hi|hey|good\s+(?:morning|evening)|test|тест)[!.?]*$/iu;
const QUICK_LOOKUP_RE =
  /^(?:команда|как\s+в\s+git|как\s+выйти\s+из|синтаксис|how\s+(?:do\s+i|to)\s+(?:exit|quit|undo|list|check|show|delete|rename)\b)/iu;

const COMPLEX_TOPIC_PATTERNS: ReadonlyArray<WeightedPattern> = [
  {
    re: /архитектур|спроектируй|дизайн\s+систем|системн\p{L}*\s+дизайн|\b(?:architect(?:ure|ural)?|system\s+design|rfc|adr)\b/iu,
    weight: 4,
    tag: "architecture",
    topic: "architecture",
  },
  {
    re: /микросервис|распредел[её]нн|консенсус|масштабиру|отказоустойчив|балансировк\p{L}*\s+нагрузк|шардиров\p{L}*|\b(?:microservices?|distributed\s+system|consensus|raft|paxos|sharding|scalability|fault[\s-]tolerant)\b/iu,
    weight: 4,
    tag: "distributed",
    topic: "distributed system",
  },
  {
    re: /миграци\p{L}*\s+(?:бд|баз|данн|схем|архитектур|проект|код|на\s+)|(?:db|database|schema)\s+migration/iu,
    weight: 4,
    tag: "migration",
    topic: "migration",
  },
  {
    re: /перепиш\p{L}*\s+.*?\s+на\s+(?:rust|go|golang|c\+\+|typescript|python)|перенес\p{L}*\s+на\s+(?:rust|go|c\+\+|typescript)|\b(?:rewrite|port|migrate)\s+.+\s+to\s+(?:rust|go|c\+\+|typescript|python)\b/iu,
    weight: 5,
    tag: "rewrite-lang",
    topic: "language rewrite",
  },
  {
    re: /состояни\p{L}*\s+гонк|дедлок|взаимн\p{L}*\s+блокировк|утечк\p{L}*\s+памят|повреждени\p{L}*\s+памят|гонк\p{L}*\s+данных|многопоточн\p{L}*|\b(?:race\s+condition|deadlock|livelock|data\s+race|memory\s+leak|use[\s-]after[\s-]free|segfault|kernel\s+panic|oom\b|corrupt(?:ion|ed)\s+state)\b/iu,
    weight: 5,
    tag: "concurrency",
    topic: "concurrency / memory",
  },
  {
    re: /аудит\s+безопасност|уязвимост|криптограф|модель\s+угроз|обход\s+аутентифик|\b(?:security\s+audit|threat\s+model|vulnerabilit(?:y|ies)|zero[\s-]trust|cryptograph(?:y|ic))\b/iu,
    weight: 4,
    tag: "security",
    topic: "security",
  },
  {
    re: /корнев\p{L}*\s+причин|плавающ\p{L}*\s+баг|нестабильн\p{L}*\s+тест|профайлинг|узк\p{L}*\s+мест|глубок\p{L}*\s+(?:отладк|анализ|рефакторинг)|\b(?:root\s+cause|heisenbug|intermittent(?:ly)?|flaky\s+test|deep\s+debug|bottleneck|profiling|flame\s*graph|post[\s-]mortem)\b/iu,
    weight: 4,
    tag: "deep-debug",
    topic: "deep debugging",
  },
  {
    re: /полностью\s+(?:перепиш|отрефактор|передела)|отрефактор\p{L}*\s+весь|несколько\s+модул|несколько\s+файл|по\s+всему\s+проект|с\s+нуля\s+реализуй|\b(?:multi[\s-]file|across\s+the\s+codebase|full\s+rewrite|rewrite\s+from\s+scratch|major\s+refactor|breaking\s+change\s+plan)\b/iu,
    weight: 4,
    tag: "multi-file",
    topic: "major refactor",
  },
  {
    re: /докажи\s+(?:теорем|корректност|лемм)|формальн\p{L}*\s+доказатель|компилятор|интерпретатор|планировщик\s+задач|\b(?:formal\s+proof|prove\s+(?:that|correctness|theorem)|type\s+checker|compiler\s+pass|scheduler\s+design)\b/iu,
    weight: 4,
    tag: "formal",
    topic: "algorithms / proofs",
  },
];

const GENERAL_TOPIC_PATTERNS: ReadonlyArray<WeightedPattern> = [
  {
    re: /отлад|баг|ошибк|исключени|падает|упал|не\s+работает|перестал\p{L}*\s+(?:работать|запускаться)|вылетает|крашит|глючит|ломает|стектрейс|трейс|лог\s+ошибк|выскакива\p{L}*\s+(?:окн|cmd|консол)|\b(?:debug|bug|error|exception|stack\s*trace|traceback|crash(?:es|ed|ing)?|broken|doesn'?t\s+work|stopped\s+working|failing|failed\s+test|regression)\b/iu,
    weight: 3,
    tag: "debug",
    topic: "debugging",
  },
  {
    re: /лагает|тормозит|фризит|подлагива|долго\s+грузит|медленно|жр[её]т\s+(?:памят|оператив|цп|cpu)|оптимизир|\b(?:lag(?:s|ging)?|stutter|freeze|slow|high\s+(?:cpu|memory|ram)|optimi[sz]e|benchmark|performance)\b/iu,
    weight: 3,
    tag: "perf",
    topic: "performance",
  },
  {
    re: /рефактор|перепроектир|интеграци|тесты|юнит[\s-]тест|интеграционн\p{L}*\s+тест|\b(?:refactor|integration|unit\s+tests?|integration\s+tests?)\b/iu,
    weight: 3,
    tag: "refactor-test",
    topic: "refactor / tests",
  },
  {
    re: /напиши\s+(?:[\p{L}\p{N}_+#.-]+\s+)?(?:функци|класс|компонент|хук|скрипт|запрос|тест|парсер|api|эндпоинт|метод|утилит|приложени)|реализуй|сделай\s+(?:мне\s+)?(?:приложени|виджет|лаунчер|сайт|бота|скрипт|автоматиз|кнопк|функци)|добавь\s+(?:функц|метод|кнопк|эндпоинт|фильтр|валидац|обработк|поддержк|тест|вкладк|график)|\b(?:write\s+(?:(?:a|an|the)\s+)?(?:[a-zA-Z0-9_+#.-]+\s+)?(?:function|class|component|hook|script|query|test|parser|api|endpoint|helper|module)|implement|add\s+(?:support|validation|handling|filtering|tests?))\b/iu,
    weight: 2,
    tag: "implement",
    topic: "coding",
  },
  {
    re: /сравни|что\s+лучше|стоит\s+ли|плюсы\s+и\s+минусы|\b(?:compare|which\s+is\s+better|trade[\s-]?offs?|pros\s+and\s+cons)\b/iu,
    weight: 2,
    tag: "compare",
    topic: "comparison",
  },
  {
    re: /настрой|сконфигурируй|подключи|автозапуск|автоматизир|\b(?:configure|set\s+up|wire\s+up|automate|schedule)\b/iu,
    weight: 2,
    tag: "config",
    topic: "setup",
  },
  {
    re: /разбери\s+код|объясни\s+(?:как\s+работает|этот\s+код|код|функци)|проверь\s+код|код[\s-]ревью|\b(?:explain\s+(?:this\s+code|this\s+function)|code\s+review|review\s+this|walk\s+through)\b/iu,
    weight: 2,
    tag: "code-review",
    topic: "code review",
  },
  {
    re: /sql|бд(?![\p{L}\p{N}_])|баз\p{L}*\s+данн|postgres|sqlite|regex|регулярк|dockerfile|ci\/cd|github\s+actions|api\b|oauth|websocket|парсер|синхронизац/iu,
    weight: 1,
    tag: "tech",
    topic: "engineering",
  },
];

function normalizePrompt(prompt: string): string {
  return prompt.replace(/\s+/g, " ").trim();
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function isArithmeticQuestion(text: string): boolean {
  const stripped = text
    .replace(/^(?:сколько\s+будет|посчитай|вычисли|what\s+is|calculate|compute|solve)\s+/iu, "")
    .replace(/[?=]/g, "")
    .replace(/,/g, ".")
    .trim();
  if (/^\d+(?:\.\d+)?\s*%\s*(?:от|of)\s*\d+(?:\.\d+)?$/iu.test(stripped)) {
    return true;
  }
  return (
    /^[\d\s+\-*/%^().×÷]+$/.test(stripped) && /\d/.test(stripped) && /[+\-*/%^×÷]/.test(stripped)
  );
}

function countRequirementClauses(prompt: string): number {
  const listLines = prompt
    .split(/\n/)
    .filter((line) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(line)).length;
  const connectors = (
    prompt.match(
      /(?:и\s+ещ[её]|а\s+также|при\s+этом|плюс(?![\p{L}\p{N}_])|кроме\s+того|чтобы(?![\p{L}\p{N}_])|\band\s+also\b|\bplus\b|\badditionally\b|\bwith\b)/giu,
    ) ?? []
  ).length;
  return listLines + Math.min(connectors, 4);
}

function formatReason(
  intent: AutoRouterIntent,
  topics: ReadonlyArray<string>,
  fallbackText: string,
): string {
  if (intent === "followup") return "short follow-up";
  if (topics.length > 0) {
    return topics.slice(0, 2).join(" · ");
  }
  return fallbackText;
}

function detectIntent(
  normalized: string,
  hasCodeBlock: boolean,
  hasStackTrace: boolean,
  matchedTags: ReadonlySet<string>,
): AutoRouterIntent {
  if (!hasCodeBlock && !hasStackTrace && isArithmeticQuestion(normalized)) return "lookup";
  if (!hasCodeBlock && !hasStackTrace && QUICK_EDIT_RE.test(normalized)) return "quick-edit";
  if (!hasCodeBlock && !hasStackTrace && LEARNING_PATTERNS.some((re) => re.test(normalized))) {
    return "learning";
  }
  if (
    !hasCodeBlock &&
    !hasStackTrace &&
    (TRANSLATE_RE.test(normalized) ||
      GREETING_RE.test(normalized) ||
      QUICK_LOOKUP_RE.test(normalized))
  ) {
    return "lookup";
  }
  if (
    matchedTags.has("architecture") ||
    matchedTags.has("distributed") ||
    matchedTags.has("migration") ||
    matchedTags.has("rewrite-lang") ||
    matchedTags.has("multi-file")
  ) {
    return "design";
  }
  if (matchedTags.has("security")) return "audit";
  if (
    matchedTags.has("concurrency") ||
    matchedTags.has("deep-debug") ||
    matchedTags.has("debug") ||
    matchedTags.has("perf") ||
    hasStackTrace
  ) {
    return "debug";
  }
  if (matchedTags.has("compare")) return "compare";
  if (
    matchedTags.has("implement") ||
    matchedTags.has("refactor-test") ||
    matchedTags.has("config")
  ) {
    return "build";
  }
  return "general";
}

export function classifyPromptComplexity(
  prompt: string,
  hasExistingContext: boolean,
  config?: AutoRouterUserConfig,
): AutoRouterClassification {
  const normalized = normalizePrompt(prompt);
  if (normalized.length === 0) {
    return {
      tier: hasExistingContext ? "followup" : "simple",
      intent: hasExistingContext ? "followup" : "lookup",
      score: 0,
      suggestUltra: false,
      preferredEffort: hasExistingContext ? null : "low",
      reason: hasExistingContext ? "empty prompt — keeping model" : "simple task",
      topics: [],
      signals: ["empty"],
    };
  }

  // User-defined custom keyword rules take priority over built-in heuristics.
  if (config) {
    const lower = normalized.toLowerCase();
    const complexHit = config.complexKeywords?.find(
      (kw) => kw.length >= 1 && lower.includes(kw.toLowerCase()),
    );
    if (complexHit) {
      return {
        tier: "complex",
        intent: "design",
        score: 8,
        suggestUltra: false,
        preferredEffort: "high",
        reason: `custom rule · ${complexHit}`,
        topics: [complexHit],
        signals: ["user-complex"],
      };
    }
    const mediumHit = config.mediumKeywords?.find(
      (kw) => kw.length >= 1 && lower.includes(kw.toLowerCase()),
    );
    if (mediumHit) {
      return {
        tier: "medium",
        intent: "build",
        score: 3,
        suggestUltra: false,
        preferredEffort: "medium",
        reason: `custom rule · ${mediumHit}`,
        topics: [mediumHit],
        signals: ["user-medium"],
      };
    }
    const simpleHit = config.simpleKeywords?.find(
      (kw) => kw.length >= 1 && lower.includes(kw.toLowerCase()),
    );
    if (simpleHit) {
      return {
        tier: "simple",
        intent: "lookup",
        score: 0,
        suggestUltra: false,
        preferredEffort: "low",
        reason: `custom rule · ${simpleHit}`,
        topics: [simpleHit],
        signals: ["user-simple"],
      };
    }
  }

  const wordCount = countWords(normalized);
  const codeFenceCount = (prompt.match(/```/g) ?? []).length / 2;
  const hasCodeBlock = codeFenceCount >= 1;
  const hasStackTrace =
    /(?:^\s*at\s+\S+\s+\(.+:\d+:\d+\)|Traceback \(most recent call last\)|Exception in thread|panic:|TypeError:|ReferenceError:|SyntaxError:)/m.test(
      prompt,
    );
  const hasFilePath =
    /(?:[A-Za-z]:\\|\bsrc\/|\bapps\/|\bpackages\/|\.tsx?\b|\.ps1\b|\.rs\b|\.py\b)/i.test(prompt);

  // 1. Short follow-ups preserve context and model when continuing an active thread.
  if (
    hasExistingContext &&
    normalized.length <= 42 &&
    wordCount <= 4 &&
    !hasCodeBlock &&
    !hasStackTrace
  ) {
    if (FOLLOWUP_PATTERNS.some((re) => re.test(normalized))) {
      return {
        tier: "followup",
        intent: "followup",
        score: 0,
        suggestUltra: false,
        preferredEffort: null,
        reason: "short follow-up",
        topics: ["follow-up"],
        signals: ["followup"],
      };
    }
    if (
      wordCount <= 2 &&
      !isArithmeticQuestion(normalized) &&
      !COMPLEX_TOPIC_PATTERNS.some((p) => p.re.test(normalized))
    ) {
      const looksLikeNewLookup = /^(?:что|кто|define|translate|переведи)(?![\p{L}\p{N}_])/iu.test(
        normalized,
      );
      if (!looksLikeNewLookup) {
        return {
          tier: "followup",
          intent: "followup",
          score: 0,
          suggestUltra: false,
          preferredEffort: null,
          reason: "short follow-up",
          topics: ["follow-up"],
          signals: ["short-followup"],
        };
      }
    }
  }

  // Recognize a bounded requested operation before scanning its subject for topic words.
  const frame = !hasCodeBlock && !hasStackTrace ? classifyOperationFrame(normalized) : null;
  if (frame === "literal") {
    return {tier:"simple", intent:"lookup", score:0, suggestUltra:false, preferredEffort:"low",
      reason:"literal text operation", topics:[], signals:["literal-operation"]};
  }
  // 2. Fast-path pure simple lookups/edits (no code dumps / stack traces).
  if (!hasCodeBlock && !hasStackTrace && !frame) {
    if (isArithmeticQuestion(normalized)) {
      return {
        tier: "simple",
        intent: "lookup",
        score: 0,
        suggestUltra: false,
        preferredEffort: "low",
        reason: "quick math",
        topics: ["math"],
        signals: ["arithmetic"],
      };
    }
    if (wordCount <= 18 && normalized.length <= 160 && QUICK_EDIT_RE.test(normalized)) {
      return {
        tier: "simple",
        intent: "quick-edit",
        score: 0,
        suggestUltra: false,
        preferredEffort: "low",
        reason: "quick edit",
        topics: ["quick edit"],
        signals: ["simple-edit"],
      };
    }
    if (
      wordCount <= 18 &&
      normalized.length <= 160 &&
      (TRANSLATE_RE.test(normalized) || GREETING_RE.test(normalized))
    ) {
      return {
        tier: "simple",
        intent: "lookup",
        score: 0,
        suggestUltra: false,
        preferredEffort: "low",
        reason: TRANSLATE_RE.test(normalized) ? "translation" : "short prompt",
        topics: [TRANSLATE_RE.test(normalized) ? "translation" : "greeting"],
        signals: ["simple-lookup"],
      };
    }
    if (wordCount <= 14 && normalized.length <= 130 && QUICK_LOOKUP_RE.test(normalized)) {
      return {
        tier: "simple",
        intent: "lookup",
        score: 1,
        suggestUltra: false,
        preferredEffort: "low",
        reason: "quick lookup",
        topics: ["lookup"],
        signals: ["quick-lookup"],
      };
    }
  }

  // 3. Semantic scoring: intent + topics + structure + scope + modifiers.
  const signals: string[] = [];
  const topics: string[] = [];
  const matchedTags = new Set<string>();
  const addTopic = (topic?: string) => {
    if (topic && !topics.includes(topic)) topics.push(topic);
  };

  // Independent changes to shared state (or partial failure + a data invariant) require
  // a strategy, but do not alone justify a flagship model. Existing scope signals may raise it.
  let score = frame ? 3 : 0;
  if (frame) { signals.push(frame); addTopic(frame === "reconcile" ? "reconcile changes" : "recover safely"); }
  let complexHitCount = 0;
  const isLearningQuery = !frame &&
    !hasCodeBlock && !hasStackTrace && LEARNING_PATTERNS.some((re) => re.test(normalized));
  const wantsSimpleExplanation =
    !hasCodeBlock && !hasStackTrace && SIMPLIFY_MODIFIER_RE.test(normalized);
  const hasUltraCue = INTENSITY_ULTRA_RE.test(prompt);

  for (const entry of COMPLEX_TOPIC_PATTERNS) {
    if (entry.re.test(prompt)) {
      matchedTags.add(entry.tag);
      signals.push(entry.tag);
      addTopic(entry.topic);
      complexHitCount += 1;
      // "What is microservices architecture?" asks to explain a term, not design a system!
      score += isLearningQuery ? 1 : entry.weight;
    }
  }

  for (const entry of GENERAL_TOPIC_PATTERNS) {
    if (entry.re.test(prompt)) {
      matchedTags.add(entry.tag);
      signals.push(entry.tag);
      addTopic(entry.topic);
      score += isLearningQuery ? Math.min(1, entry.weight) : entry.weight;
    }
  }

  if (isLearningQuery) {
    signals.push("learning");
    if (topics.length === 0) addTopic("explanation");
  }
  if (wantsSimpleExplanation) {
    signals.push("simplify");
    score = Math.max(0, score - 1);
  }
  if (hasCodeBlock) {
    signals.push("code-block");
    score += codeFenceCount >= 2 ? 3 : 2;
    addTopic("code");
  }
  if (hasStackTrace) {
    signals.push("stack-trace");
    score += 3;
    addTopic("error log");
  }
  if (hasFilePath && !isLearningQuery) {
    signals.push("file-ref");
    score += 1;
  }

  const requirementClauses = countRequirementClauses(prompt);
  if (requirementClauses >= 4) {
    signals.push("multi-req");
    score += 3;
    addTopic("multi-requirement");
  } else if (requirementClauses >= 2) {
    signals.push("several-req");
    score += 1;
  }

  // Length contribution (gentle curve so long explanations stay fair).
  if (normalized.length >= 1600) {
    score += 5;
    signals.push("very-long");
  } else if (normalized.length >= 1000) {
    score += 4;
    signals.push("long");
  } else if (normalized.length >= 500) {
    score += 2;
    signals.push("medium-long");
  } else if (normalized.length >= 260) {
    score += 1;
    signals.push("moderate-length");
  }

  if (hasUltraCue) {
    signals.push("ultra-cue");
    score += 3;
  }

  // Pure short learning question with no code/error dump -> keep simple!
  if (
    isLearningQuery &&
    !hasCodeBlock &&
    !hasStackTrace &&
    wordCount <= 18 &&
    normalized.length <= 160
  ) {
    if (topics.includes("explanation") || wantsSimpleExplanation || complexHitCount <= 2) {
      return {
        tier: "simple",
        intent: "learning",
        score: Math.min(score, 1),
        suggestUltra: false,
        preferredEffort: "low",
        reason: topics.length > 0 ? `explanation · ${topics[0]}` : "short explanation",
        topics: topics.length > 0 ? topics : ["explanation"],
        signals,
      };
    }
  }

  // Pure short plain question with no technical signals -> simple.
  if (score === 0 && wordCount <= 8 && normalized.length <= 70 && !hasCodeBlock && !hasStackTrace) {
    return {
      tier: "simple",
      intent: "general",
      score: 0,
      suggestUltra: false,
      preferredEffort: "low",
      reason: "short prompt",
      topics: [],
      signals: ["short-plain"],
    };
  }

  const intent = frame ? "design" : detectIntent(normalized, hasCodeBlock, hasStackTrace, matchedTags);

  // Complex: needs user approval before sending on Astra High (or optional Astra Ultra).
  // Require strong complex topic signal OR high multi-signal score (>= 8) / very long prompt (>= 1100 chars).
  const isStrongComplex =
    (!isLearningQuery && complexHitCount >= 1 && score >= 4) ||
    score >= 8 ||
    (codeFenceCount >= 2 && hasStackTrace) ||
    normalized.length >= 1100;
  if (isStrongComplex) {
    const suggestUltra =
      hasUltraCue ||
      score >= 9 ||
      (complexHitCount >= 2 && score >= 8) ||
      normalized.length >= 2200;
    return {
      tier: "complex",
      intent,
      score,
      suggestUltra,
      preferredEffort: "high",
      reason: formatReason(intent, topics, "complex task"),
      topics,
      signals,
    };
  }

  // Medium-High (debugging, stack trace, perf, tests/refactor, code block).
  if (
    hasStackTrace ||
    hasCodeBlock ||
    matchedTags.has("debug") ||
    matchedTags.has("perf") ||
    matchedTags.has("refactor-test") ||
    score >= 4
  ) {
    return {
      tier: "medium",
      intent,
      score: Math.max(score, 3),
      suggestUltra: false,
      preferredEffort: "high",
      reason: formatReason(intent, topics, "medium task"),
      topics,
      signals,
    };
  }

  // Simple fallback if score <= 1 and no medium intent hit.
  if (score <= 1 && intent === "general") {
    return {
      tier: "simple",
      intent,
      score,
      suggestUltra: false,
      preferredEffort: "low",
      reason: "simple task",
      topics,
      signals: signals.length > 0 ? signals : ["default-simple"],
    };
  }

  return {
    tier: "medium",
    intent,
    score: Math.max(score, 2),
    suggestUltra: false,
    preferredEffort: "medium",
    reason: formatReason(intent, topics, "medium task"),
    topics,
    signals: signals.length > 0 ? signals : ["default-medium"],
  };
}

function modelTextFields(
  model: Pick<AutoRouterCatalogModel, "slug" | "name" | "shortName" | "aliases">,
): ReadonlyArray<string> {
  return [model.slug, model.name, model.shortName ?? "", ...(model.aliases ?? [])]
    .map((value) => value.toLowerCase())
    .filter((value) => value.length > 0);
}

export function isHydrogenModel(
  model: Pick<AutoRouterCatalogModel, "slug" | "name" | "shortName" | "aliases">,
): boolean {
  return modelTextFields(model).some((text) => /hydrogen/i.test(text));
}

function getExcludedKeywords(config?: AutoRouterUserConfig): ReadonlyArray<string> {
  if (config?.excludedKeywords !== undefined) return config.excludedKeywords;
  return [];
}

function isModelExcluded(
  model: Pick<AutoRouterCatalogModel, "slug" | "name" | "shortName" | "aliases">,
  excluded: ReadonlyArray<string>,
): boolean {
  if (excluded.length === 0) return false;
  const fields = modelTextFields(model);
  return excluded.some((kw) => {
    const clean = kw.trim().toLowerCase();
    return clean.length >= 1 && fields.some((text) => text.includes(clean));
  });
}

const UNIVERSAL_SIMPLE_RE = /\b(?:luna|haiku|flash|mini|nano|lite|small|instant|3b|4b|7b|8b|9b)\b/i;
const UNIVERSAL_MEDIUM_RE =
  /\b(?:helium|sonnet|sol|terra|plus|medium|coder|deepseek|qwen|llama)\b/i;
const UNIVERSAL_COMPLEX_RE =
  /\b(?:astra|opus|o3|o1|r1|reasoner|thinking|ultra|max|large|heavy|70b|405b)\b/i;
const UNIVERSAL_LIGHT_EXCLUDE_RE = /\b(?:mini|flash|lite|nano|haiku|luna|small|3b|4b|7b|8b)\b/i;

export type ConfiguredSlotIssue =
  | "provider missing" | "model missing" | "provider unavailable"
  | "provider locked" | "sub-provider unavailable" | "model excluded";

export function configuredModelIssue(
  provider: AutoRouterCatalogProvider,
  model: AutoRouterCatalogModel,
  lockedProvider: string | null,
  excluded: ReadonlyArray<string>,
): ConfiguredSlotIssue | null {
  if (lockedProvider && provider.driverKind !== lockedProvider) return "provider locked";
  if (!isProviderUsable(provider)) return "provider unavailable";
  if (!isSubProviderUsable(provider, model)) return "sub-provider unavailable";
  if (isModelExcluded(model, excluded)) return "model excluded";
  return null;
}

export function configuredSlotIssue(
  providers: readonly AutoRouterCatalogProvider[],
  slot: AutoRouterSlotTarget,
  lockedProvider: string | null,
  excluded: readonly string[],
): ConfiguredSlotIssue | null {
  const provider = providers.find((entry) => entry.instanceId === slot.instanceId);
  if (!provider) return "provider missing";
  if (lockedProvider && provider.driverKind !== lockedProvider) return "provider locked";
  if (!isProviderUsable(provider)) return "provider unavailable";
  const model = provider.models.find((entry) => entry.slug === slot.model);
  return model ? configuredModelIssue(provider, model, lockedProvider, excluded) : "model missing";
}

function resolveConfiguredSlot(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  slot: AutoRouterSlotTarget | null | undefined,
  lockedProvider: string | null,
  excluded: ReadonlyArray<string>,
): CatalogMatch | null {
  if (!slot) return null;
  const match = findModelBySlug(providers, slot.instanceId, slot.model);
  return match && !configuredModelIssue(match.provider, match.model, lockedProvider, excluded) ? match : null;
}

function eligibleCatalog(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  lockedProvider: string | null,
  config?: AutoRouterUserConfig,
): AutoRouterCatalogProvider[] {
  const excluded = getExcludedKeywords(config);
  return providers
    .filter(
      (provider) =>
        (!lockedProvider || provider.driverKind === lockedProvider) && isProviderUsable(provider),
    )
    .map((provider) => ({
      ...provider,
      models: provider.models.filter(
        (model) => isSubProviderUsable(provider, model) && !isModelExcluded(model, excluded),
      ),
    }));
}

export function canRouteTo(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  selection: AutoRouterSelection,
  lockedProvider: string | null,
  config?: AutoRouterUserConfig,
  explicit = false,
): boolean {
  const target = resolveConfiguredSlot(
    providers,
    selection,
    lockedProvider,
    getExcludedKeywords(config),
  );
  if (!target) return false;
  const descriptor = findReasoningDescriptor(target.model);
  const efforts =
    selection.options?.filter(
      (opt) => opt.id === descriptor?.id || REASONING_OPTION_IDS.has(opt.id),
    ) ?? [];
  const options = descriptor?.options ?? [];
  for (const effort of efforts) {
    if (typeof effort.value !== "string") continue;
    const choice = options.find((item) => item.id === effort.value);
    if (options.length && !choice) return false;
    if (
      !explicit &&
      (isManualOnlyEffortValue(effort.value) || (choice && isManualOnlyEffortValue(choice.label)))
    )
      return false;
  }
  if (descriptor && !efforts.some((item) => item.id === descriptor.id)) {
    const current = descriptor.currentValue;
    const fallback =
      options.find((opt) => opt.id === current) ?? options.find((opt) => opt.isDefault);
    if (
      (typeof current === "string" && isManualOnlyEffortValue(current)) ||
      (fallback &&
        (isManualOnlyEffortValue(fallback.id) || isManualOnlyEffortValue(fallback.label))) ||
      (options.length > 0 &&
        options.every(
          (item) => isManualOnlyEffortValue(item.id) || isManualOnlyEffortValue(item.label),
        ))
    )
      return false;
  }
  return true;
}

function findUniversalModel(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  matcher: (model: AutoRouterCatalogModel) => boolean,
  lockedProvider: string | null,
  excluded: ReadonlyArray<string>,
  excludeInstanceId?: string | null,
): CatalogMatch | null {
  const candidates: CatalogMatch[] = [];
  for (const provider of providers) {
    if (lockedProvider && provider.driverKind !== lockedProvider) continue;
    if (excludeInstanceId && provider.instanceId === excludeInstanceId) continue;
    if (!isProviderUsable(provider)) continue;
    if (provider.authStatus && provider.authStatus === "unauthenticated") continue;
    for (const model of provider.models) {
      if (isModelExcluded(model, excluded)) continue;
      if (!isSubProviderUsable(provider, model)) continue;
      if (matcher(model)) {
        candidates.push({ provider, model });
      }
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const customDiff = Number(Boolean(a.model.isCustom)) - Number(Boolean(b.model.isCustom));
    if (customDiff !== 0) return customDiff;
    return Number(isFastVariant(a.model)) - Number(isFastVariant(b.model));
  });
  return candidates[0] ?? null;
}

function findUniversalSimpleModel(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  lockedProvider: string | null,
  excluded: ReadonlyArray<string>,
  excludeInstanceId?: string | null,
): CatalogMatch | null {
  return (
    findUniversalModel(
      providers,
      (m) => modelTextFields(m).some((t) => UNIVERSAL_SIMPLE_RE.test(t)),
      lockedProvider,
      excluded,
      excludeInstanceId,
    ) ??
    findUniversalModel(
      providers,
      (m) => !modelTextFields(m).some((t) => UNIVERSAL_COMPLEX_RE.test(t)),
      lockedProvider,
      excluded,
      excludeInstanceId,
    )
  );
}

function findUniversalMediumModel(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  lockedProvider: string | null,
  excluded: ReadonlyArray<string>,
): CatalogMatch | null {
  return (
    findUniversalModel(
      providers,
      (m) =>
        modelTextFields(m).some((t) => UNIVERSAL_MEDIUM_RE.test(t)) &&
        !modelTextFields(m).some((t) => UNIVERSAL_COMPLEX_RE.test(t)),
      lockedProvider,
      excluded,
    ) ??
    findUniversalModel(
      providers,
      (m) =>
        modelTextFields(m).some((t) => /\bpro\b/i.test(t)) &&
        !modelTextFields(m).some((t) => UNIVERSAL_COMPLEX_RE.test(t)),
      lockedProvider,
      excluded,
    ) ??
    findUniversalModel(
      providers,
      (m) => !modelTextFields(m).some((t) => UNIVERSAL_COMPLEX_RE.test(t)),
      lockedProvider,
      excluded,
    )
  );
}

function findUniversalComplexModel(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  lockedProvider: string | null,
  excluded: ReadonlyArray<string>,
): CatalogMatch | null {
  return (
    findUniversalModel(
      providers,
      (m) =>
        modelTextFields(m).some((t) => UNIVERSAL_COMPLEX_RE.test(t)) &&
        !modelTextFields(m).some((t) => UNIVERSAL_LIGHT_EXCLUDE_RE.test(t)),
      lockedProvider,
      excluded,
    ) ??
    findUniversalModel(
      providers,
      (m) =>
        modelTextFields(m).some((t) => /\bpro\b/i.test(t)) &&
        !modelTextFields(m).some((t) => UNIVERSAL_LIGHT_EXCLUDE_RE.test(t)),
      lockedProvider,
      excluded,
    ) ??
    findUniversalModel(
      providers,
      (m) => !modelTextFields(m).some((t) => UNIVERSAL_LIGHT_EXCLUDE_RE.test(t)),
      lockedProvider,
      excluded,
    )
  );
}

function isProviderUsable(provider: AutoRouterCatalogProvider): boolean {
  if (provider.authStatus === "unauthenticated") return false;
  if (!provider.enabled || !provider.isAvailable || !provider.installed) return false;
  if (provider.status === "ready") return true;
  if (provider.status !== "warning") return false;
  if (provider.subProviders && provider.subProviders.length > 0) {
    return provider.subProviders.some((sp) => sp.unavailableReason === undefined);
  }
  return provider.authStatus === "authenticated" && provider.models.length > 0;
}

function isSubProviderUsable(
  provider: AutoRouterCatalogProvider,
  model: AutoRouterCatalogModel,
): boolean {
  if (!model.subProvider || !provider.subProviders || provider.subProviders.length === 0) {
    return true;
  }
  const match = provider.subProviders.find((sp) => sp.name === model.subProvider);
  return match !== undefined && match.unavailableReason === undefined;
}

function isOfficialGeminiProvider(provider: AutoRouterCatalogProvider): boolean {
  if (!OFFICIAL_GEMINI_DRIVERS.has(provider.driverKind.toLowerCase())) {
    return false;
  }
  if (provider.authStatus && provider.authStatus !== "authenticated") {
    return false;
  }
  return isProviderUsable(provider);
}

function isOfficialOpenAIProvider(provider: AutoRouterCatalogProvider): boolean {
  if (!OFFICIAL_OPENAI_DRIVERS.has(provider.driverKind.toLowerCase())) {
    return false;
  }
  if (provider.authStatus && provider.authStatus === "unauthenticated") {
    return false;
  }
  return isProviderUsable(provider);
}

function matchesTokenFamily(model: AutoRouterCatalogModel, tokens: ReadonlyArray<RegExp>): boolean {
  return modelTextFields(model).some((text) => tokens.every((re) => re.test(text)));
}

interface CatalogMatch {
  readonly provider: AutoRouterCatalogProvider;
  readonly model: AutoRouterCatalogModel;
}

function findModelInProviders(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  predicate: (provider: AutoRouterCatalogProvider) => boolean,
  modelMatcher: (model: AutoRouterCatalogModel) => boolean,
  lockedProvider?: string | null,
): CatalogMatch | null {
  const candidates: CatalogMatch[] = [];
  for (const provider of providers) {
    if (lockedProvider && provider.driverKind !== lockedProvider) continue;
    if (!predicate(provider)) continue;
    for (const model of provider.models) {
      if (!isSubProviderUsable(provider, model)) continue;
      if (modelMatcher(model)) {
        candidates.push({ provider, model });
      }
    }
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => Number(Boolean(a.model.isCustom)) - Number(Boolean(b.model.isCustom)));
  return candidates[0] ?? null;
}

function findReasoningDescriptor(model: AutoRouterCatalogModel): AutoRouterOptionDescriptor | null {
  const descriptors = model.capabilities?.optionDescriptors;
  if (!descriptors || descriptors.length === 0) return null;
  const byRole = descriptors.find((d) => d.type === "select" && d.role === "reasoning");
  if (byRole) return byRole;
  return descriptors.find((d) => d.type === "select" && REASONING_OPTION_IDS.has(d.id)) ?? null;
}

function isManualOnlyEffortValue(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return MANUAL_ONLY_EFFORTS.has(normalized) || /^(?:ultra|max|maximum)[-_]/i.test(normalized);
}

function effortFallbackOrder(desired: AutoRouterEffort): ReadonlyArray<string> {
  switch (desired) {
    case "low":
      return ["low", "medium", "minimal", "high"];
    case "medium":
      return ["medium", "low", "high"];
    case "high":
      return ["high", "medium", "low"];
  }
}

export function resolveSafeEffortOption(
  model: AutoRouterCatalogModel,
  desired: AutoRouterEffort,
): {
  readonly option: AutoRouterOptionSelection | null;
  readonly resolvedEffort: AutoRouterEffort | null;
} {
  const descriptor = findReasoningDescriptor(model);
  if (!descriptor || !descriptor.options || descriptor.options.length === 0) {
    return { option: null, resolvedEffort: null };
  }
  const allowed = descriptor.options.filter(
    (choice) => !isManualOnlyEffortValue(choice.id) && !isManualOnlyEffortValue(choice.label),
  );
  if (allowed.length === 0) {
    return { option: null, resolvedEffort: null };
  }

  for (const target of effortFallbackOrder(desired)) {
    const match = allowed.find(
      (choice) =>
        choice.id.trim().toLowerCase() === target || choice.label.trim().toLowerCase() === target,
    );
    if (match) {
      const effort: AutoRouterEffort =
        target === "low" || target === "medium" || target === "high" ? target : desired;
      return {
        option: { id: descriptor.id, value: match.id },
        resolvedEffort: effort,
      };
    }
  }
  return { option: null, resolvedEffort: null };
}

function resolveManualUltraEffortOption(model: AutoRouterCatalogModel): {
  readonly option: AutoRouterOptionSelection;
  readonly effort: "ultra" | "max";
} | null {
  const descriptor = findReasoningDescriptor(model);
  if (!descriptor || !descriptor.options || descriptor.options.length === 0) {
    return null;
  }
  const ultra = descriptor.options.find(
    (c) => c.id.trim().toLowerCase() === "ultra" || c.label.trim().toLowerCase() === "ultra",
  );
  if (ultra) {
    return { option: { id: descriptor.id, value: ultra.id }, effort: "ultra" };
  }
  const max = descriptor.options.find(
    (c) =>
      c.id.trim().toLowerCase() === "max" ||
      c.label.trim().toLowerCase() === "max" ||
      c.id.trim().toLowerCase() === "maximum",
  );
  if (max) {
    return { option: { id: descriptor.id, value: max.id }, effort: "max" };
  }
  return null;
}

function resolveManualExtraEffortOption(model: AutoRouterCatalogModel): {
  readonly option: AutoRouterOptionSelection;
  readonly effort: "extra";
} | null {
  const descriptor = findReasoningDescriptor(model);
  if (!descriptor || !descriptor.options || descriptor.options.length === 0) {
    return null;
  }
  const extra = descriptor.options.find((c) => {
    const id = c.id.trim().toLowerCase();
    const label = c.label.trim().toLowerCase();
    return (
      id === "extra" ||
      id === "xhigh" ||
      id === "extra-high" ||
      id === "extra_high" ||
      label === "extra" ||
      label === "extra high"
    );
  });
  return extra ? { option: { id: descriptor.id, value: extra.id }, effort: "extra" } : null;
}

function formatEffortTitle(effort: AutoRouterApprovedEffort | null): string {
  if (!effort) return "";
  switch (effort) {
    case "low":
      return "Low";
    case "medium":
      return "Medium";
    case "high":
      return "High";
    case "extra":
      return "Extra";
    case "ultra":
      return "Ultra";
    case "max":
      return "Max";
  }
}

function buildOptionsWithExplicitChoice(
  match: CatalogMatch,
  effortOption: AutoRouterOptionSelection | null,
  currentSelection: AutoRouterCurrentSelection,
): ReadonlyArray<AutoRouterOptionSelection> | undefined {
  const sameModel =
    currentSelection.instanceId === match.provider.instanceId &&
    currentSelection.model === match.model.slug;
  const descriptor = findReasoningDescriptor(match.model);

  if (sameModel && currentSelection.options && currentSelection.options.length > 0) {
    const next = currentSelection.options.filter(
      (opt) => descriptor === null || opt.id !== descriptor.id,
    );
    if (effortOption) next.push(effortOption);
    return next.length > 0 ? next : undefined;
  }

  return effortOption ? [effortOption] : undefined;
}

function buildOptionsForTarget(
  match: CatalogMatch,
  desiredEffort: AutoRouterEffort,
  currentSelection: AutoRouterCurrentSelection,
): {
  readonly options: ReadonlyArray<AutoRouterOptionSelection> | undefined;
  readonly resolvedEffort: AutoRouterEffort | null;
} {
  const { option: effortOption, resolvedEffort } = resolveSafeEffortOption(
    match.model,
    desiredEffort,
  );
  return {
    options: buildOptionsWithExplicitChoice(match, effortOption, currentSelection),
    resolvedEffort,
  };
}

function findModelBySlug(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  instanceId: string,
  modelSlug: string,
): CatalogMatch | null {
  const provider = providers.find((entry) => entry.instanceId === instanceId);
  if (!provider) return null;
  const model = provider.models.find((entry) => entry.slug === modelSlug);
  if (!model) return null;
  return { provider, model };
}

function sameSelection(left: AutoRouterSelection, right: AutoRouterSelection): boolean {
  if (left.instanceId !== right.instanceId || left.model !== right.model) return false;
  const leftOpts = left.options ?? [];
  const rightOpts = right.options ?? [];
  if (leftOpts.length !== rightOpts.length) return false;
  return leftOpts.every((l) => rightOpts.some((r) => r.id === l.id && r.value === l.value));
}

function formatModelLabel(
  model: AutoRouterCatalogModel | undefined,
  fallbackSlug: string,
  effort: AutoRouterApprovedEffort | null,
): string {
  const base = model?.shortName || model?.name || fallbackSlug;
  const suffix = formatEffortTitle(effort);
  return suffix ? `${base} ${suffix}` : base;
}

const GPT_6_LUNA_TOKENS = [/\bgpt\b/i, /\b6\b/i, /\bluna\b/i];
const GPT_62_SOL_TOKENS = [/gpt/i, /6[.\-_]?2/i, /\bsol\b/i];
const GPT_62_ASTRA_TOKENS = [/gpt/i, /6[.\-_]?2/i, /\bastra\b/i];
const GPT_63_ASTRA_TOKENS = [/gpt/i, /6[.\-_]?3/i, /\bastra\b/i];
// Inside an already-verified official Gemini/Antigravity provider, "Helium" alone is unambiguous (e.g. "Helium Medium").
const HELIUM_ONLY_TOKENS = [/\bhelium\b/i];

function isFastVariant(model: AutoRouterCatalogModel): boolean {
  return modelTextFields(model).some((text) => /\bfast\b/i.test(text));
}

function findPreferredModel(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  predicate: (provider: AutoRouterCatalogProvider) => boolean,
  modelMatcher: (model: AutoRouterCatalogModel) => boolean,
  lockedProvider?: string | null,
): CatalogMatch | null {
  const candidates: CatalogMatch[] = [];
  for (const provider of providers) {
    if (lockedProvider && provider.driverKind !== lockedProvider) continue;
    if (!predicate(provider)) continue;
    for (const model of provider.models) {
      if (!isSubProviderUsable(provider, model)) continue;
      if (modelMatcher(model)) {
        candidates.push({ provider, model });
      }
    }
  }
  if (candidates.length === 0) return null;
  // Prefer non-custom and non-Fast standard catalog models first.
  candidates.sort((a, b) => {
    const customDiff = Number(Boolean(a.model.isCustom)) - Number(Boolean(b.model.isCustom));
    if (customDiff !== 0) return customDiff;
    return Number(isFastVariant(a.model)) - Number(isFastVariant(b.model));
  });
  return candidates[0] ?? null;
}

function isGpt6LunaModel(model: AutoRouterCatalogModel): boolean {
  return modelTextFields(model).some(
    (text) =>
      GPT_6_LUNA_TOKENS.every((re) => re.test(text)) &&
      !/5[.\-_]6/i.test(text) &&
      !/6[.\-_][1-9]/i.test(text),
  );
}

function findOpenCodeGpt6Luna(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  lockedProvider?: string | null,
): CatalogMatch | null {
  return findPreferredModel(
    providers,
    (provider) => provider.driverKind.toLowerCase() === "opencode" && isProviderUsable(provider),
    isGpt6LunaModel,
    lockedProvider,
  );
}

function findGpt6Luna(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  lockedProvider?: string | null,
): CatalogMatch | null {
  return (
    findOpenCodeGpt6Luna(providers, lockedProvider) ??
    findPreferredModel(providers, isOfficialOpenAIProvider, isGpt6LunaModel, lockedProvider) ??
    findPreferredModel(providers, isProviderUsable, isGpt6LunaModel, lockedProvider)
  );
}

function findGpt62Sol(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  lockedProvider?: string | null,
): CatalogMatch | null {
  return (
    findModelInProviders(
      providers,
      isOfficialOpenAIProvider,
      (model) => matchesTokenFamily(model, GPT_62_SOL_TOKENS),
      lockedProvider,
    ) ??
    findModelInProviders(
      providers,
      isProviderUsable,
      (model) => matchesTokenFamily(model, GPT_62_SOL_TOKENS),
      lockedProvider,
    )
  );
}

function findGpt62Astra(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  lockedProvider?: string | null,
): CatalogMatch | null {
  return (
    findPreferredModel(
      providers,
      isOfficialOpenAIProvider,
      (model) => matchesTokenFamily(model, GPT_63_ASTRA_TOKENS) && !isFastVariant(model),
      lockedProvider,
    ) ??
    findPreferredModel(
      providers,
      isOfficialOpenAIProvider,
      (model) => matchesTokenFamily(model, GPT_62_ASTRA_TOKENS) && !isFastVariant(model),
      lockedProvider,
    ) ??
    findPreferredModel(
      providers,
      isProviderUsable,
      (model) => matchesTokenFamily(model, GPT_62_ASTRA_TOKENS),
      lockedProvider,
    ) ??
    findPreferredModel(
      providers,
      isProviderUsable,
      (model) => matchesTokenFamily(model, GPT_63_ASTRA_TOKENS),
      lockedProvider,
    )
  );
}

function findOfficialGeminiHelium(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  lockedProvider?: string | null,
): CatalogMatch | null {
  return findModelInProviders(
    providers,
    isOfficialGeminiProvider,
    (model) => !model.isCustom && matchesTokenFamily(model, HELIUM_ONLY_TOKENS),
    lockedProvider,
  );
}

function readCurrentEffort(
  selection: AutoRouterCurrentSelection,
  model?: AutoRouterCatalogModel,
): AutoRouterEffort | null {
  const descriptor = model ? findReasoningDescriptor(model) : null;
  const option = selection.options?.find((opt) =>
    descriptor ? opt.id === descriptor.id : REASONING_OPTION_IDS.has(opt.id),
  );
  if (!option || typeof option.value !== "string") return null;
  const v = option.value.toLowerCase();
  if (v === "low" || v === "medium" || v === "high") return v;
  return null;
}

function buildComplexApprovalOptions(
  input: AutoRouterInput,
  astra: CatalogMatch,
  suggestUltra: boolean,
  recommendedEffort: AutoRouterEffort = "high",
): ReadonlyArray<AutoRouterApprovalOption> {
  const options: AutoRouterApprovalOption[] = [];
  const lockedProvider = input.lockedProvider ?? null;

  const ultra =
    resolveManualUltraEffortOption(astra.model) ?? resolveManualExtraEffortOption(astra.model);
  if (ultra) {
    const ultraOpts = buildOptionsWithExplicitChoice(astra, ultra.option, input.currentSelection);
    options.push({
      id: "astra-ultra",
      label: formatModelLabel(astra.model, astra.model.slug, ultra.effort),
      effort: ultra.effort,
      driverKind: astra.provider.driverKind,
      selection: {
        instanceId: astra.provider.instanceId,
        model: astra.model.slug,
        ...(ultraOpts ? { options: ultraOpts } : {}),
      },
      isRecommended: suggestUltra,
    });
  }

  const highBuilt = buildOptionsForTarget(astra, recommendedEffort, input.currentSelection);
  options.push({
    id: "astra-high",
    label: formatModelLabel(astra.model, astra.model.slug, highBuilt.resolvedEffort),
    effort: highBuilt.resolvedEffort,
    driverKind: astra.provider.driverKind,
    selection: {
      instanceId: astra.provider.instanceId,
      model: astra.model.slug,
      ...(highBuilt.options ? { options: highBuilt.options } : {}),
    },
    isRecommended: !suggestUltra || !ultra,
  });

  // Quota-saving fallback option: configured medium slot -> official Helium High -> Sol Medium -> universal medium.
  const excluded = getExcludedKeywords(input.config);
  const mediumFallback =
    resolveConfiguredSlot(input.providers, input.config?.mediumSlot, lockedProvider, excluded) ??
    findOfficialGeminiHelium(input.providers, lockedProvider) ??
    findGpt62Sol(input.providers, lockedProvider) ??
    findUniversalMediumModel(input.providers, lockedProvider, excluded);
  if (mediumFallback && mediumFallback.model.slug !== astra.model.slug) {
    const isHelium = /\bhelium\b/i.test(mediumFallback.model.slug);
    const built = buildOptionsForTarget(
      mediumFallback,
      isHelium ? "high" : "medium",
      input.currentSelection,
    );
    options.push({
      id: "fallback-medium",
      label: formatModelLabel(
        mediumFallback.model,
        mediumFallback.model.slug,
        built.resolvedEffort,
      ),
      effort: built.resolvedEffort,
      driverKind: mediumFallback.provider.driverKind,
      selection: {
        instanceId: mediumFallback.provider.instanceId,
        model: mediumFallback.model.slug,
        ...(built.options ? { options: built.options } : {}),
      },
      isRecommended: false,
    });
  }

  return options;
}

function buildHeliumHighApprovalOptions(
  input: AutoRouterInput,
  helium: CatalogMatch,
): ReadonlyArray<AutoRouterApprovalOption> {
  const options: AutoRouterApprovalOption[] = [];
  const extra = resolveManualExtraEffortOption(helium.model);
  if (extra) {
    const extraOpts = buildOptionsWithExplicitChoice(helium, extra.option, input.currentSelection);
    options.push({
      id: "helium-extra",
      label: formatModelLabel(helium.model, helium.model.slug, extra.effort),
      effort: extra.effort,
      driverKind: helium.provider.driverKind,
      selection: {
        instanceId: helium.provider.instanceId,
        model: helium.model.slug,
        ...(extraOpts ? { options: extraOpts } : {}),
      },
      isRecommended: false,
    });
  }

  const highBuilt = buildOptionsForTarget(helium, "high", input.currentSelection);
  options.push({
    id: "helium-high",
    label: formatModelLabel(helium.model, helium.model.slug, highBuilt.resolvedEffort),
    effort: highBuilt.resolvedEffort,
    driverKind: helium.provider.driverKind,
    selection: {
      instanceId: helium.provider.instanceId,
      model: helium.model.slug,
      ...(highBuilt.options ? { options: highBuilt.options } : {}),
    },
    isRecommended: true,
  });

  const mediumBuilt = buildOptionsForTarget(helium, "medium", input.currentSelection);
  options.push({
    id: "fallback-medium",
    label: formatModelLabel(helium.model, helium.model.slug, mediumBuilt.resolvedEffort),
    effort: mediumBuilt.resolvedEffort,
    driverKind: helium.provider.driverKind,
    selection: {
      instanceId: helium.provider.instanceId,
      model: helium.model.slug,
      ...(mediumBuilt.options ? { options: mediumBuilt.options } : {}),
    },
    isRecommended: false,
  });

  return options;
}

function makeKeepCurrentDecision(
  input: AutoRouterInput,
  classification: AutoRouterClassification,
  reason: string,
  extra: {
    readonly usedFallback?: boolean;
    readonly providerUnavailable?: boolean;
    readonly blockedReason?: string;
  } = {},
): AutoRouterDecision {
  const currentMatch = findModelBySlug(
    input.providers,
    input.currentSelection.instanceId,
    input.currentSelection.model,
  );
  const currentEffort = readCurrentEffort(input.currentSelection, currentMatch?.model);
  const label = formatModelLabel(currentMatch?.model, input.currentSelection.model, currentEffort);
  return {
    enabled: input.enabled,
    tier: classification.tier,
    intent: classification.intent,
    score: classification.score,
    suggestUltra: false,
    requiresApproval: false,
    approvalOptions: [],
    reason,
    topics: classification.topics,
    label,
    shortLabel: label,
    effort: currentEffort,
    driverKind: currentMatch?.provider.driverKind ?? input.currentSelection.driverKind ?? null,
    selection: {
      instanceId: input.currentSelection.instanceId,
      model: input.currentSelection.model,
      ...(input.currentSelection.options ? { options: input.currentSelection.options } : {}),
    },
    changedSelection: false,
    usedFallback: extra.usedFallback ?? false,
    keptCurrent: true,
    providerUnavailable: extra.providerUnavailable ?? false,
    ...(extra.blockedReason ? { blockedReason: extra.blockedReason } : {}),
    ...(currentMatch?.model ? { matchedModel: currentMatch.model } : {}),
  };
}

function applyEconomicProfile(input: AutoRouterInput, classification: AutoRouterClassification, baseline: CatalogMatch) {
  if (input.config?.economicProfile === false || classification.tier === "followup" ||
      classification.reason === "boost reply" ||
      input.config?.[`${classification.tier}Slot` as "simpleSlot" | "mediumSlot" | "complexSlot"]) return null;
  const speedIsNonStandard = (input.currentSelection.options ?? []).some(o =>
    /speed|fast|service.?tier/i.test(o.id) && (/fast|turbo|priority/i.test(String(o.value)) || (o.value === true && /fast/i.test(o.id))));
  const choose = baseline.provider.driverKind === "antigravity" ? chooseEconomicGemini : chooseEconomicGpt;
  return choose({
    provider: baseline.provider, baselineModel: baseline.model, classification,
    currentModel: input.currentSelection.model, speedIsNonStandard,
    explicitCandidateEfforts: model => (["low","medium","high"] as const).filter(effort => {
      const resolved = resolveSafeEffortOption(model, effort);
      const speedDefault = (model.capabilities?.optionDescriptors ?? []).some(desc =>
        /speed|fast|service.?tier/i.test(desc.id) &&
        (/fast|turbo|priority/i.test(String(desc.currentValue)) ||
          (desc.currentValue===true && /fast/i.test(desc.id)) ||
          (desc.currentValue===undefined && desc.options?.some(o=>o.isDefault && /fast|turbo|priority/i.test(o.id+" "+o.label)))));
      return resolved.option !== null && resolved.resolvedEffort === effort &&
        !speedDefault && !isFastVariant(model);
    }),
  });
}

function makeTargetDecision(
  input: AutoRouterInput,
  classification: AutoRouterClassification,
  match: CatalogMatch,
  desiredEffort: AutoRouterEffort,
  reason: string,
  usedFallback: boolean,
  approval: {
    readonly requiresApproval?: boolean;
    readonly approvalTitle?: string;
    readonly approvalOptions?: ReadonlyArray<AutoRouterApprovalOption>;
    readonly suggestUltra?: boolean;
  } = {},
): AutoRouterDecision {
  // Complex cards must be constructed for the final model; optimize simple/medium before building options.
  if (classification.tier !== "complex" && !approval.requiresApproval) {
    const economic = applyEconomicProfile(input, classification, match);
    if (economic) {
      match = { provider: match.provider, model: economic.model };
      desiredEffort = economic.effort;
      reason += " · economy profile";
    }
  }
  const { options, resolvedEffort } = buildOptionsForTarget(
    match,
    desiredEffort,
    input.currentSelection,
  );
  const selection: AutoRouterSelection = {
    instanceId: match.provider.instanceId,
    model: match.model.slug,
    ...(options ? { options } : {}),
  };
  const label = formatModelLabel(match.model, match.model.slug, resolvedEffort);
  return {
    enabled: input.enabled,
    tier: classification.tier,
    intent: classification.intent,
    score: classification.score,
    suggestUltra: approval.suggestUltra ?? false,
    requiresApproval: approval.requiresApproval ?? false,
    ...(approval.approvalTitle ? { approvalTitle: approval.approvalTitle } : {}),
    approvalOptions: approval.approvalOptions ?? [],
    reason,
    topics: classification.topics,
    label,
    shortLabel: label,
    effort: resolvedEffort,
    driverKind: match.provider.driverKind,
    selection,
    changedSelection: !sameSelection(selection, input.currentSelection),
    usedFallback,
    keptCurrent: false,
    providerUnavailable: false,
    matchedModel: match.model,
  };
}

export interface TopicTurn {
  readonly text: string;
  readonly runId?: string | undefined;
  readonly boostSource?: string | undefined;
}

interface RecentTopic {
  readonly terms: Set<string>;
  readonly complexity: number;
}

const newSubject =
  /^(?:(?:another|new|different|unrelated)\s+(?:topic|question|task)|(?:сменим|смени)\s+тему|(?:новая|другая)\s+(?:тема|задача)|(?:новый|другой)\s+вопрос)(?=$|[\s:,.!—-])[\s:,.!—-]*/iu;
const namedReturn = /^(?:back to|return to|continue with|верн[её]мся к|вернись к|продолжи про)\s+/iu;
const vagueReference =
  /^(?:the other one|which one|the previous one|what about that|а тот|а второй|а первый|а тот вариант|а что с этим)[.?!]*$/iu;
const commonWords = new Set(
  (
    "the and for with from this that what how please write explain fix implement design build create " +
    "code task make change tests test update about add and how is continue in on at to of our your their my we you it are was were be been being or by as наш наша наше нашей нашего этот эта это этой этого текущий текущей предыдущий предыдущей " +
    "для что это как про этот эту мне пожалуйста напиши сделай исправь добавь объясни реализуй разработай код тест тесты"
  ).split(/\s+/),
);

const standaloneLookup = /^(?:what\s+(?:is|are)\s+|define\s+|translate\s+|что\s+такое\s+|дай\s+определение\s+|переведи\s+)/iu;
const explicitContextReference =
  /(?:\b(?:in|for|from|using)\s+(?:our|this|that|the\s+(?:previous|above|current))\b|(?:^|[\s(,])(?:в|для|из|по)\s+(?:наш[\p{L}]*|эт[\p{L}]*|предыдущ[\p{L}]*|текущ[\p{L}]*)(?=$|[\s,.!?]))/iu;

const implementationContinuation =
  /^(?:(?:and\s+)?(?:now\s+)?(?:implement|build|fix)\s+(?:it|that|this)|(?:(?:а\s+)?теперь\s+)?(?:реализуй|сделай|исправь)(?:\s+(?:это|его|ее|её))?)[.!?]*$/iu;

function topicTerms(text: string): Set<string> {
  const tokens =
    text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/ё/g, "е")
      .match(/[\p{L}\p{N}_]+(?:[./-][\p{L}\p{N}_]+)*/gu) ?? [];
  return new Set(
    tokens.filter((t) => t.length >= 2 && !commonWords.has(t) && !/^\d+$/.test(t)).slice(0, 64),
  );
}

function relatedness(query: Set<string>, topic: RecentTopic): number {
  let shared = 0;
  for (const word of query) if (topic.terms.has(word)) shared++;
  if (!shared) return 0;
  return Math.min(
    1,
    shared / Math.max(1, Math.min(query.size, topic.terms.size)) + (shared >= 2 ? 0.35 : 0),
  );
}

function contextualStep(
  prompt: string,
  topics: RecentTopic[],
  active: RecentTopic | undefined,
  config?: AutoRouterUserConfig,
  hasContext = true,
) {
  const text = prompt.trim();
  const shift = newSubject.test(text);
  const subject = text.replace(newSubject, "");
  const returning = namedReturn.test(subject);
  const query = subject.replace(namedReturn, "");
  const base = classifyPromptComplexity(query, false, config);
  const terms = topicTerms(query);
  const explicitRule = base.signals.some((s) => s.startsWith("user-"));
  const implicit =
    !shift && !returning && (implementationContinuation.test(text) || FOLLOWUP_PATTERNS.some((re) => re.test(text.replace(/[!.]+$/, ""))));
  // A standalone lookup is not automatically a continuation of a difficult project.
  const contextReference = !shift && explicitContextReference.test(text);
  const independentLookup =
    !shift && !returning && !contextReference &&
    base.tier === "simple" && (base.intent === "lookup" || base.intent === "learning") &&
    (base.signals.includes("literal-operation") || standaloneLookup.test(subject));
  const matches = topics
    .map((topic) => {
      const match = relatedness(terms, topic);
      const k = shift || independentLookup ? 0
        : implicit ? Number(topic === active)
        : contextReference && match > 0 ? Math.max(0.9, match) : match;
      return {topic, k};
    })
    .filter((match) => match.k >= 0.5)
    .sort((a, b) => b.k - a.k);
  const first = matches[0];
  const ambiguous =
    hasContext &&
    !shift &&
    !independentLookup &&
    !explicitRule &&
    (!text ||
      vagueReference.test(text) ||
      (implicit && !active) ||
      (returning && !first) ||
      (contextReference && !first && base.tier === "simple") ||
      (!!first && !!matches[1] && first.k - matches[1].k < 0.15) ||
      (!first &&
        !implicit &&
        classifyPromptComplexity(subject, true, config).signals.includes("short-followup")));
  const q = base.tier === "complex" ? 3 : base.tier === "medium" ? 2 : 1;
  const complexity = Math.max(q, ...matches.map(({ k, topic }) => k * topic.complexity));
  const tier = complexity >= 2.6 ? "complex" : complexity >= 1.65 ? "medium" : "simple";
  const classification: AutoRouterClassification = ambiguous
    ? {
        ...base,
        tier: "followup",
        intent: "followup",
        preferredEffort: null,
        suggestUltra: false,
        reason: "uncertain topic",
        signals: ["context-uncertain"],
      }
    : explicitRule || tier === base.tier
      ? base
      : {
          ...base,
          tier,
          preferredEffort: tier === "complex" ? "high" : "medium",
          suggestUltra: false,
          score: Math.max(base.score, tier === "complex" ? 8 : 3),
          reason: "related task",
          signals: [...base.signals, "related-task"],
        };
  return {
    classification,
    terms,
    match: first && first.k >= 0.85 ? first.topic : undefined,
    implicit,
    ambiguous,
    complexity: explicitRule ? q : complexity,
  };
}

// Oldest first. Keep only the most recent subjects, moving a resumed subject to the end.
function collectRecentTopics(turns: readonly TopicTurn[], config?: AutoRouterUserConfig) {
  const topics: RecentTopic[] = [];
  const byRun = new Map<string, RecentTopic>();
  let active: RecentTopic | undefined;
  for (const turn of turns.slice(-20)) {
    if (!turn.text.trim()) {
      active = undefined;
      continue;
    }
    const step = contextualStep(turn.text.slice(0, 4096), topics, active, config, topics.length > 0);
    const previous = turn.boostSource ? byRun.get(turn.boostSource) : step.match;
    if (turn.boostSource ? !previous : step.ambiguous) {
      active = undefined;
      continue;
    }
    if (previous && topics.includes(previous)) topics.splice(topics.indexOf(previous), 1);
    const terms = new Set([...(previous?.terms ?? []), ...(step.implicit ? [] : step.terms)]);
    active = {
      terms: new Set([...terms].slice(-64)),
      complexity: Math.max(previous?.complexity ?? 0, turn.boostSource ? 3 : step.complexity),
    };
    if (previous) for (const [run, topic] of byRun) if (topic === previous) byRun.set(run, active);
    if (turn.runId) byRun.set(turn.runId, active);
    topics.push(active);
    if (topics.length > 6) topics.shift();
  }
  return { topics, active };
}

const recentTopicCache = new WeakMap<
  readonly TopicTurn[],
  {
    rules: string;
    history: ReturnType<typeof collectRecentTopics>;
  }
>();

export function classifyWithRecentTopics(
  prompt: string,
  turns: readonly TopicTurn[],
  config?: AutoRouterUserConfig,
) {
  const rules = JSON.stringify([
    config?.simpleKeywords,
    config?.mediumKeywords,
    config?.complexKeywords,
  ]);
  let cached = recentTopicCache.get(turns);
  if (!cached || cached.rules !== rules) {
    cached = { rules, history: collectRecentTopics(turns, config) };
    recentTopicCache.set(turns, cached);
  }
  return contextualStep(prompt, cached.history.topics, cached.history.active, config).classification;
}

export function resolveAutoRouterDecision(input: AutoRouterInput): AutoRouterDecision {
  const decision = resolveAutoRouterDecisionCore(input);
  if (!input.enabled || decision.tier === "followup") return decision;
  const slot = input.config?.[`${decision.tier}Slot` as "simpleSlot" | "mediumSlot" | "complexSlot"];
  if (!slot) return decision;
  const issue = configuredSlotIssue(input.providers, slot, input.lockedProvider ?? null, getExcludedKeywords(input.config));
  if (!issue) return decision;
  return {
    ...decision,
    // Preserve the existing fallback/confirmation behavior; make the substitution visible.
    reason: `${decision.reason} · configured model: ${issue}`,
    usedFallback: decision.usedFallback || !decision.providerUnavailable,
  };
}

function resolveAutoRouterDecisionCore(input: AutoRouterInput): AutoRouterDecision {
  if (!input.enabled) {
    return makeKeepCurrentDecision(
      input,
      {
        tier: "followup",
        intent: "general",
        score: 0,
        suggestUltra: false,
        preferredEffort: null,
        reason: "manual mode",
        topics: [],
        signals: [],
      },
      "manual mode",
    );
  }

  input = {
    ...input,
    providers: eligibleCatalog(input.providers, input.lockedProvider ?? null, input.config),
  };
  const rulesClassification = input.recentTurns && input.hasExistingContext
    ? classifyWithRecentTopics(input.prompt, input.recentTurns, input.config)
    : classifyPromptComplexity(
    input.prompt,
    input.hasExistingContext,
    input.config,
  );
  const rawClassification = guardedBetaClassification(input, rulesClassification);
  const attachmentCount = input.attachmentCount ?? 0;
  const messageCount = input.messageCount ?? 0;
  const classification: AutoRouterClassification =
    attachmentCount > 0 &&
    (rawClassification.tier === "simple" || rawClassification.tier === "followup")
      ? {
          ...rawClassification,
          tier: "medium",
          preferredEffort: "medium",
          reason:
            input.prompt.trim().length === 0
              ? "has attachment"
              : `${rawClassification.reason} · has attachment`,
          signals: [...rawClassification.signals, "attachment"],
        }
      : !input.recentTurns && messageCount >= 10 && rawClassification.tier === "simple"
        ? {
            ...rawClassification,
            tier: "medium",
            preferredEffort: "medium",
            reason: `${rawClassification.reason} · long thread (${messageCount})`,
            signals: [...rawClassification.signals, "long-thread"],
          }
        : rawClassification;
  const lockedProvider = input.lockedProvider ?? null;
  const excluded = getExcludedKeywords(input.config);
  const askBeforeHeliumExtra = input.config?.askBeforeHeliumExtra ?? true;
  const askBeforeAstra = classification.signals.includes("beta-complex") || (input.config?.askBeforeAstra ?? true);

  if (classification.tier === "followup") {
    const candidates = classification.signals.includes("context-uncertain")
      ? [input.currentSelection] : [input.lastUsedSelection, input.currentSelection];
    for (const previous of candidates) {
      if (!previous) continue;
      const match = findModelBySlug(input.providers, previous.instanceId, previous.model);
      if (!match) continue;
      if (!canRouteTo(input.providers, previous, lockedProvider, input.config)) {
        const descriptor = findReasoningDescriptor(match.model);
        const safe = resolveSafeEffortOption(match.model, "high");
        if (!safe.option) continue;
        const options = (previous.options ?? []).filter(
          (opt) => opt.id !== descriptor?.id && !REASONING_OPTION_IDS.has(opt.id),
        );
        const selection = { ...previous, options: [...options, safe.option] };
        return {
          ...makeKeepCurrentDecision(
            { ...input, currentSelection: selection },
            classification,
            classification.reason,
          ),
          changedSelection: !sameSelection(selection, input.currentSelection),
        };
      }
      return {
        ...makeKeepCurrentDecision(
          { ...input, currentSelection: previous },
          classification,
          classification.reason,
        ),
        changedSelection: !sameSelection(previous, input.currentSelection),
      };
    }
    return makeKeepCurrentDecision(input, classification, "No safe follow-up model available", {
      providerUnavailable: true,
    });
  }

  if (classification.tier === "simple") {
    const customSimple = resolveConfiguredSlot(
      input.providers,
      input.config?.simpleSlot,
      lockedProvider,
      excluded,
    );
    if (customSimple) {
      return makeTargetDecision(
        input,
        classification,
        customSimple,
        "low",
        classification.reason,
        false,
      );
    }
    const openCodeLuna = findOpenCodeGpt6Luna(input.providers, lockedProvider);
    if (openCodeLuna && !isModelExcluded(openCodeLuna.model, excluded)) {
      return makeTargetDecision(
        input,
        classification,
        openCodeLuna,
        "low",
        classification.reason,
        false,
      );
    }
    const heliumLow = findOfficialGeminiHelium(input.providers, lockedProvider);
    if (heliumLow && !isModelExcluded(heliumLow.model, excluded)) {
      return makeTargetDecision(
        input,
        classification,
        heliumLow,
        "low",
        `${classification.reason} · OpenCode Luna unavailable → Helium Low`,
        true,
      );
    }
    const luna = findGpt6Luna(input.providers, lockedProvider);
    if (luna && !isModelExcluded(luna.model, excluded)) {
      return makeTargetDecision(
        input,
        classification,
        luna,
        "low",
        `${classification.reason} · OpenCode Luna/Helium unavailable`,
        true,
      );
    }
    const sol = findGpt62Sol(input.providers, lockedProvider);
    if (sol && !isModelExcluded(sol.model, excluded)) {
      return makeTargetDecision(
        input,
        classification,
        sol,
        "low",
        `${classification.reason} · Luna/Helium unavailable`,
        true,
      );
    }
    const universalSimple = findUniversalSimpleModel(input.providers, lockedProvider, excluded);
    if (universalSimple) {
      return makeTargetDecision(
        input,
        classification,
        universalSimple,
        "low",
        classification.reason,
        false,
      );
    }
    return makeKeepCurrentDecision(input, classification, "No simple-tier model available", {
      usedFallback: true,
      providerUnavailable: true,
      blockedReason: "simple-models-unavailable",
    });
  }

  if (classification.tier === "medium") {
    const desiredEffort: AutoRouterEffort =
      classification.preferredEffort === "high" ? "high" : "medium";
    const mediumTarget =
      resolveConfiguredSlot(input.providers, input.config?.mediumSlot, lockedProvider, excluded) ??
      (() => {
        const h = findOfficialGeminiHelium(input.providers, lockedProvider);
        return h && !isModelExcluded(h.model, excluded) ? h : null;
      })();
    if (mediumTarget) {
      if (
        askBeforeHeliumExtra &&
        desiredEffort === "high" &&
        resolveManualExtraEffortOption(mediumTarget.model)
      ) {
        const baseName =
          mediumTarget.model.shortName || mediumTarget.model.name || mediumTarget.model.slug;
        return makeTargetDecision(
          input,
          classification,
          mediumTarget,
          "high",
          classification.reason,
          false,
          {
            requiresApproval: true,
            approvalTitle: `Higher complexity — pick ${baseName} High or Extra?`,
            approvalOptions: buildHeliumHighApprovalOptions(input, mediumTarget),
            suggestUltra: false,
          },
        );
      }
      return makeTargetDecision(
        input,
        classification,
        mediumTarget,
        desiredEffort,
        classification.reason,
        false,
      );
    }
    const solFallback = findGpt62Sol(input.providers, lockedProvider);
    if (solFallback && !isModelExcluded(solFallback.model, excluded)) {
      return makeTargetDecision(
        input,
        classification,
        solFallback,
        desiredEffort,
        `${classification.reason} · Helium unavailable`,
        true,
      );
    }
    const universalMedium = findUniversalMediumModel(input.providers, lockedProvider, excluded);
    if (universalMedium) {
      if (
        askBeforeHeliumExtra &&
        desiredEffort === "high" &&
        resolveManualExtraEffortOption(universalMedium.model)
      ) {
        const baseName =
          universalMedium.model.shortName ||
          universalMedium.model.name ||
          universalMedium.model.slug;
        return makeTargetDecision(
          input,
          classification,
          universalMedium,
          "high",
          classification.reason,
          false,
          {
            requiresApproval: true,
            approvalTitle: `Higher complexity — pick ${baseName} High or Extra?`,
            approvalOptions: buildHeliumHighApprovalOptions(input, universalMedium),
            suggestUltra: false,
          },
        );
      }
      return makeTargetDecision(
        input,
        classification,
        universalMedium,
        desiredEffort,
        classification.reason,
        false,
      );
    }
    return makeKeepCurrentDecision(input, classification, "No medium-tier model available", {
      usedFallback: true,
      providerUnavailable: true,
      blockedReason: "medium-models-unavailable",
    });
  }

  // Complex tier -> never auto-select Ultra/Max; ask approval before dispatching flagship model!
  let complexTarget =
    resolveConfiguredSlot(input.providers, input.config?.complexSlot, lockedProvider, excluded) ??
    (() => {
      const a = findGpt62Astra(input.providers, lockedProvider);
      return a && !isModelExcluded(a.model, excluded) ? a : null;
    })() ??
    findUniversalComplexModel(input.providers, lockedProvider, excluded);
  if (complexTarget) {
    const economic = applyEconomicProfile(input, classification, complexTarget);
    const economicReason = economic ? `${classification.reason} · economy profile` : classification.reason;
    const complexEffort = economic?.effort ?? "high";
    if (economic) complexTarget = {provider:complexTarget.provider,model:economic.model};
    if (!askBeforeAstra) {
      return makeTargetDecision(
        input,
        classification,
        complexTarget,
        complexEffort,
        economicReason,
        false,
      );
    }
    const approvalOptions = buildComplexApprovalOptions(
      input,
      complexTarget,
      classification.suggestUltra,
      complexEffort,
    );
    const baseName =
      complexTarget.model.shortName || complexTarget.model.name || complexTarget.model.slug;
    return makeTargetDecision(
      input,
      classification,
      complexTarget,
      complexEffort,
      economicReason,
      false,
      {
        requiresApproval: true,
        approvalTitle: classification.suggestUltra
          ? `Very complex prompt — pick level for ${baseName}?`
          : `Complex prompt — confirm ${baseName}?`,
        approvalOptions,
        suggestUltra: classification.suggestUltra,
      },
    );
  }
  return makeKeepCurrentDecision(input, classification, "No complex-tier model available", {
    usedFallback: true,
    providerUnavailable: true,
    blockedReason: "gpt-6.2-astra-unavailable",
  });
}

export function formatAutoRouterStatusText(decision: AutoRouterDecision): string {
  if (decision.requiresApproval) {
    if (decision.approvalOptions.some((o) => o.id === "helium-extra")) {
      return `${decision.shortLabel} (Extra available) · confirm`;
    }
    return `${decision.shortLabel}${decision.approvalOptions.some((o) => o.id === "astra-ultra") ? " (Ultra/Max available)" : ""} · confirm`;
  }
  return `${decision.shortLabel} · ${decision.reason}`;
}

export interface AutoRouterEscalateInput {
  readonly prompt: string;
  readonly runModel: string;
  readonly runEffort?: string | null | undefined;
  readonly providers: ReadonlyArray<AutoRouterCatalogProvider>;
  readonly currentSelection: AutoRouterCurrentSelection;
  readonly lockedProvider?: string | null | undefined;
  readonly config?: AutoRouterUserConfig | undefined;
}

export function resolveHeliumLowRetryOption(
  providers: ReadonlyArray<AutoRouterCatalogProvider>,
  currentSelection: AutoRouterCurrentSelection,
  lockedProvider?: string | null,
  config?: AutoRouterUserConfig,
): AutoRouterApprovalOption | null {
  providers = eligibleCatalog(providers, lockedProvider ?? null, config);
  const excluded = getExcludedKeywords(config);
  const otherProviders = providers.filter((p) => p.instanceId !== currentSelection.instanceId);
  const target =
    resolveConfiguredSlot(providers, config?.fallbackSlot, lockedProvider ?? null, excluded) ??
    findOfficialGeminiHelium(otherProviders, lockedProvider) ??
    findUniversalSimpleModel(
      providers,
      lockedProvider ?? null,
      excluded,
      currentSelection.instanceId,
    ) ??
    findOfficialGeminiHelium(providers, lockedProvider) ??
    findUniversalSimpleModel(providers, lockedProvider ?? null, excluded);
  if (!target) return null;
  const built = buildOptionsForTarget(target, "low", currentSelection);
  return {
    id: "fallback-medium",
    label: formatModelLabel(target.model, target.model.slug, built.resolvedEffort),
    effort: built.resolvedEffort,
    driverKind: target.provider.driverKind,
    selection: {
      instanceId: target.provider.instanceId,
      model: target.model.slug,
      ...(built.options ? { options: built.options } : {}),
    },
    isRecommended: true,
  };
}

export function resolveEscalateDecision(input: AutoRouterEscalateInput): AutoRouterDecision | null {
  const lockedProvider = input.lockedProvider ?? null;
  input = { ...input, providers: eligibleCatalog(input.providers, lockedProvider, input.config) };
  const excluded = getExcludedKeywords(input.config);
  const modelLower = input.runModel.toLowerCase();
  const effortLower = (input.runEffort ?? "").trim().toLowerCase();
  const routerInput: AutoRouterInput = {
    prompt: input.prompt,
    providers: input.providers,
    currentSelection: input.currentSelection,
    hasExistingContext: true,
    config: input.config,
    lockedProvider,
    enabled: true,
  };
  const baseClassification: AutoRouterClassification = {
    tier: "medium",
    intent: "general",
    score: 4,
    suggestUltra: false,
    preferredEffort: "medium",
    reason: "boost reply",
    topics: [],
    signals: ["manual-escalate"],
  };

  const isLuna = /\bluna\b/i.test(modelLower);
  const isHelium = /\bhelium\b/i.test(modelLower);
  const isAstra = /\bastra\b/i.test(modelLower);
  const isHigh = effortLower === "high";
  const isLow = effortLower === "low" || effortLower === "minimal" || (isHelium && !effortLower);

  const slot = (target: AutoRouterSlotTarget | null | undefined) =>
    resolveConfiguredSlot(input.providers, target, lockedProvider, excluded);
  const medium = slot(input.config?.mediumSlot);
  const complex = slot(input.config?.complexSlot);
  const isSimple =
    isLuna ||
    input.config?.simpleSlot?.model === input.runModel ||
    UNIVERSAL_SIMPLE_RE.test(modelLower);
  const boostComplex =
    isAstra ||
    (!isSimple &&
      !isHelium &&
      (isHigh ||
        (!effortLower && UNIVERSAL_MEDIUM_RE.test(modelLower)) ||
        complex?.model.slug === input.runModel ||
        UNIVERSAL_COMPLEX_RE.test(modelLower)));
  if (boostComplex) {
    const target =
      complex ??
      findGpt62Astra(input.providers, lockedProvider) ??
      findUniversalComplexModel(input.providers, lockedProvider, excluded);
    if (!target) return null;
    const options = buildComplexApprovalOptions(routerInput, target, true).filter(
      (option) =>
        option.id !== "fallback-medium" &&
        (option.selection.model !== input.runModel ||
          (option.effort && option.effort !== effortLower)),
    );
    if (!options.length) return null;
    return makeTargetDecision(
      routerInput,
      { ...baseClassification, tier: "complex", suggestUltra: true, preferredEffort: "high" },
      target,
      "high",
      "boost reply",
      false,
      {
        requiresApproval: true,
        approvalTitle: "Boost reply — choose a model",
        approvalOptions: options,
        suggestUltra: options.some((o) => o.id === "astra-ultra"),
      },
    );
  }

  // 2. Helium High -> never auto-run Extra/Astra; show approval card.
  if (isHelium && isHigh) {
    const helium = findOfficialGeminiHelium(input.providers, lockedProvider);
    const astra =
      complex ??
      findGpt62Astra(input.providers, lockedProvider) ??
      findUniversalComplexModel(input.providers, lockedProvider, excluded);
    if (!complex && helium && resolveManualExtraEffortOption(helium.model)) {
      const options: AutoRouterApprovalOption[] = [];
      const extra = resolveManualExtraEffortOption(helium.model)!;
      const extraOpts = buildOptionsWithExplicitChoice(
        helium,
        extra.option,
        input.currentSelection,
      );
      options.push({
        id: "helium-extra",
        label: formatModelLabel(helium.model, helium.model.slug, extra.effort),
        effort: extra.effort,
        driverKind: helium.provider.driverKind,
        selection: {
          instanceId: helium.provider.instanceId,
          model: helium.model.slug,
          ...(extraOpts ? { options: extraOpts } : {}),
        },
        isRecommended: false,
      });
      if (astra) {
        const astraBuilt = buildOptionsForTarget(astra, "high", input.currentSelection);
        options.push({
          id: "astra-high",
          label: formatModelLabel(astra.model, astra.model.slug, astraBuilt.resolvedEffort),
          effort: astraBuilt.resolvedEffort,
          driverKind: astra.provider.driverKind,
          selection: {
            instanceId: astra.provider.instanceId,
            model: astra.model.slug,
            ...(astraBuilt.options ? { options: astraBuilt.options } : {}),
          },
          isRecommended: true,
        });
      }
      const highBuilt = buildOptionsForTarget(helium, "high", input.currentSelection);
      options.push({
        id: "helium-high",
        label: formatModelLabel(helium.model, helium.model.slug, highBuilt.resolvedEffort),
        effort: highBuilt.resolvedEffort,
        driverKind: helium.provider.driverKind,
        selection: {
          instanceId: helium.provider.instanceId,
          model: helium.model.slug,
          ...(highBuilt.options ? { options: highBuilt.options } : {}),
        },
        isRecommended: !astra,
      });
      return makeTargetDecision(
        routerInput,
        { ...baseClassification, tier: "complex", preferredEffort: "high" },
        astra ?? helium,
        "high",
        "boost above Helium High",
        false,
        {
          requiresApproval: true,
          approvalTitle: "Boost above Helium High — which model should run?",
          approvalOptions: options,
          suggestUltra: false,
        },
      );
    }
    if (astra) {
      return makeTargetDecision(
        routerInput,
        { ...baseClassification, tier: "complex", preferredEffort: "high" },
        astra,
        "high",
        "boost · Astra",
        false,
        {
          requiresApproval: true,
          approvalTitle: "Boost reply — confirm model",
          approvalOptions: buildComplexApprovalOptions(routerInput, astra, false),
          suggestUltra: false,
        },
      );
    }
    return null;
  }

  const effort = isSimple || isLow ? "medium" : "high";
  const target =
    medium ??
    findOfficialGeminiHelium(input.providers, lockedProvider) ??
    findGpt62Sol(input.providers, lockedProvider) ??
    findUniversalMediumModel(input.providers, lockedProvider, excluded);
  if (!target) return null;
  const decision = makeTargetDecision(
    routerInput,
    { ...baseClassification, preferredEffort: effort },
    target,
    effort,
    "boost · one tier up",
    false,
  );
  if (
    target.model.slug === input.runModel &&
    (!decision.effort || decision.effort === effortLower || decision.effort === "low")
  )
    return null;
  return decision;
}
