import {contextPlan} from "./autoRouterBetaContext.ts";
import assert from "node:assert/strict";
import type { AutoRouterInput } from "./autoRouter.ts";
import {inferAutoRouterLearnedV3} from "./autoRouterLearnedV3.ts";
import {clearBetaReceipt,readBetaReceipt,storeBetaReceipt} from "./autoRouterBeta.ts";
import { describe, it } from "node:test";

import {
  type AutoRouterCatalogProvider,
  type AutoRouterCurrentSelection,
  canRouteTo,
  configuredSlotIssue,
  classifyPromptComplexity,
  classifyWithRecentTopics,
  isHydrogenModel,
  resolveAutoRouterDecision,
  resolveEscalateDecision,
  resolveHeliumLowRetryOption,
  resolveSafeEffortOption,
} from "./autoRouter.ts";

const STANDARD_EFFORTS = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
  { id: "ultra", label: "Ultra" },
  { id: "max", label: "Max" },
];

const CODEX_PROVIDER: AutoRouterCatalogProvider = {
  instanceId: "codex",
  driverKind: "codex",
  displayName: "Codex",
  enabled: true,
  installed: true,
  status: "ready",
  isAvailable: true,
  authStatus: "authenticated",
  models: [
    {
      slug: "gpt-6-luna",
      name: "GPT-6 Luna",
      shortName: "GPT-6 Luna",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "reasoningEffort",
            type: "select",
            role: "reasoning",
            label: "Reasoning effort",
            options: STANDARD_EFFORTS,
          },
        ],
      },
    },
    {
      slug: "gpt-5.6-luna",
      name: "GPT-5.6 Luna",
      shortName: "GPT-5.6 Luna",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "reasoningEffort",
            type: "select",
            role: "reasoning",
            label: "Reasoning effort",
            options: STANDARD_EFFORTS,
          },
        ],
      },
    },
    {
      slug: "gpt-6.2-sol",
      name: "GPT-6.2 Sol",
      shortName: "GPT-6.2 Sol",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "reasoningEffort",
            type: "select",
            role: "reasoning",
            label: "Reasoning effort",
            options: STANDARD_EFFORTS,
          },
        ],
      },
    },
    {
      slug: "gpt-6.2-astra",
      name: "GPT-6.2 Astra",
      shortName: "GPT-6.2 Astra",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "reasoningEffort",
            type: "select",
            role: "reasoning",
            label: "Reasoning effort",
            options: STANDARD_EFFORTS,
          },
        ],
      },
    },
  ],
};

const GEMINI_OFFICIAL_PROVIDER: AutoRouterCatalogProvider = {
  instanceId: "antigravity",
  driverKind: "antigravity",
  displayName: "Antigravity",
  enabled: true,
  installed: true,
  status: "ready",
  isAvailable: true,
  authStatus: "authenticated",
  models: [
    {
      slug: "gemini-helium",
      name: "Gemini Helium",
      shortName: "Gemini Helium",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "thought_level",
            type: "select",
            role: "reasoning",
            label: "Thinking",
            options: [
              { id: "low", label: "Low" },
              { id: "medium", label: "Medium" },
              { id: "high", label: "High" },
              { id: "max", label: "Max" },
            ],
          },
        ],
      },
    },
    {
      slug: "gemini-4-hydrogen",
      name: "Gemini 4 Hydrogen",
      shortName: "Gemini Hydrogen",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "thought_level",
            type: "select",
            role: "reasoning",
            label: "Thinking",
            options: STANDARD_EFFORTS,
          },
        ],
      },
    },
  ],
};

const OPENCODE_UNOFFICIAL_PROVIDER: AutoRouterCatalogProvider = {
  instanceId: "opencode",
  driverKind: "opencode",
  displayName: "OpenCode",
  enabled: true,
  installed: true,
  status: "ready",
  isAvailable: true,
  authStatus: "authenticated",
  models: [
    {
      slug: "google/gemini-helium",
      name: "Gemini Helium",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "variant",
            type: "select",
            role: "reasoning",
            options: STANDARD_EFFORTS,
          },
        ],
      },
    },
    {
      slug: "openai/gpt-6-luna",
      name: "GPT-6 Luna",
      shortName: "GPT-6 Luna",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "variant",
            type: "select",
            role: "reasoning",
            options: STANDARD_EFFORTS,
          },
        ],
      },
    },
    {
      slug: "opencode/deepseek-v4.1-flash-free",
      name: "DeepSeek V4.1 Flash Free",
      shortName: "DeepSeek V4.1",
      isCustom: false,
      capabilities: null,
    },
    {
      slug: "opencode/big-pickle",
      name: "Big Pickle",
      shortName: "Big Pickle",
      isCustom: false,
      capabilities: null,
    },
    {
      slug: "opencode/gemini-4-hydrogen-free",
      name: "Gemini 4 Hydrogen",
      isCustom: false,
      capabilities: null,
    },
  ],
};

const MANUAL_SELECTION: AutoRouterCurrentSelection = {
  instanceId: "codex",
  driverKind: "codex",
  model: "gpt-6.2-sol",
  options: [{ id: "reasoningEffort", value: "ultra" }],
};

describe("T3 AutoRouter — 38 synthetic RU/EN prompt routing cases", () => {
  const cases: ReadonlyArray<{
    readonly id: string;
    readonly prompt: string;
    readonly hasContext: boolean;
    readonly expectedTier: "simple" | "medium" | "complex" | "followup";
    readonly expectedModel: string;
    readonly expectedEffort: "low" | "medium" | "high" | null;
  }> = [
    // --- Arithmetic (RU/EN) ---
    {
      id: "arith-1",
      prompt: "2 + 2",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "arith-2",
      prompt: "сколько будет 15 * 48?",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "arith-3",
      prompt: "12% от 350",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "arith-4",
      prompt: "What is 2^10?",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "arith-5",
      prompt: "calculate (144 / 12) + 7",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },

    // --- Definitions & quick lookups (RU/EN) ---
    {
      id: "def-1",
      prompt: "Что такое замыкание в JavaScript?",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "def-2",
      prompt: "Определение идемпотентности REST API",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "def-3",
      prompt: "What is a mutex?",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "def-4",
      prompt: "Define dependency injection",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "def-5",
      prompt: "Переведи на английский: привет мир",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "def-6",
      prompt: "How do I exit vim?",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },

    // --- Simple edits (RU/EN) ---
    {
      id: "edit-1",
      prompt: "Исправь опечатку в заголовке",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "edit-2",
      prompt: "Переименуй переменную tmp в count",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "edit-3",
      prompt: "Удали лишний импорт React",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "edit-4",
      prompt: "Fix typo in README.md",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "edit-5",
      prompt: "Rename variable x to totalPrice",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },
    {
      id: "edit-6",
      prompt: "Remove unused import from App.tsx",
      hasContext: false,
      expectedTier: "simple",
      expectedModel: "openai/gpt-6-luna",
      expectedEffort: "low",
    },

    // --- Medium tasks & everyday coding/debugging (RU/EN) ---
    {
      id: "med-1",
      prompt: "Напиши функцию debounce на TypeScript",
      hasContext: false,
      expectedTier: "medium",
      expectedModel: "gemini-helium",
      expectedEffort: "medium",
    },
    {
      id: "med-2",
      prompt: "Сравни SQLite и PostgreSQL для локального десктоп-приложения",
      hasContext: false,
      expectedTier: "medium",
      expectedModel: "gemini-helium",
      expectedEffort: "medium",
    },
    {
      id: "med-3",
      prompt: "Write a React hook for debounced search input",
      hasContext: false,
      expectedTier: "medium",
      expectedModel: "gemini-helium",
      expectedEffort: "medium",
    },
    {
      id: "med-4",
      prompt: "Implement pagination for the users API endpoint",
      hasContext: false,
      expectedTier: "medium",
      expectedModel: "gemini-helium",
      expectedEffort: "medium",
    },
    {
      id: "med-5",
      prompt: "Настрой Dockerfile для Node.js приложения с multi-stage сборкой",
      hasContext: false,
      expectedTier: "medium",
      expectedModel: "gemini-helium",
      expectedEffort: "medium",
    },
    {
      id: "med-6",
      prompt: "Помоги отладить ошибку в обработчике формы, при отправке падает TypeError",
      hasContext: false,
      expectedTier: "medium",
      expectedModel: "gemini-helium",
      expectedEffort: "high",
    },
    {
      id: "med-7",
      prompt:
        "Debug why this test is failing:\nTypeError: Cannot read properties of undefined (reading 'id')\n  at mapUser (src/users.ts:42:17)",
      hasContext: false,
      expectedTier: "medium",
      expectedModel: "gemini-helium",
      expectedEffort: "high",
    },
    {
      id: "med-8",
      prompt: "Отрефактори функцию parseConfig и добавь unit tests для крайних случаев",
      hasContext: false,
      expectedTier: "medium",
      expectedModel: "gemini-helium",
      expectedEffort: "high",
    },

    // --- Complex tasks: architecture, concurrency, deep debug, migration (RU/EN) ---
    {
      id: "cmp-1",
      prompt:
        "Спроектируй архитектуру распределённой очереди задач с отказоустойчивостью и exactly-once доставкой",
      hasContext: false,
      expectedTier: "complex",
      expectedModel: "gpt-6.2-astra",
      expectedEffort: "high",
    },
    {
      id: "cmp-2",
      prompt: "Design a distributed caching architecture with sharding and consensus failover",
      hasContext: false,
      expectedTier: "complex",
      expectedModel: "gpt-6.2-astra",
      expectedEffort: "high",
    },
    {
      id: "cmp-3",
      prompt: "Найди состояние гонки и утечку памяти в многопоточном воркере",
      hasContext: false,
      expectedTier: "complex",
      expectedModel: "gpt-6.2-astra",
      expectedEffort: "high",
    },
    {
      id: "cmp-4",
      prompt: "Investigate intermittent deadlock and race condition in the connection pool",
      hasContext: false,
      expectedTier: "complex",
      expectedModel: "gpt-6.2-astra",
      expectedEffort: "high",
    },
    {
      id: "cmp-5",
      prompt: "Составь план миграции БД с PostgreSQL на шардированный кластер без даунтайма",
      hasContext: false,
      expectedTier: "complex",
      expectedModel: "gpt-6.2-astra",
      expectedEffort: "high",
    },
    {
      id: "cmp-6",
      prompt: "Perform a full security audit and threat model for our OAuth/PKCE auth flow",
      hasContext: false,
      expectedTier: "complex",
      expectedModel: "gpt-6.2-astra",
      expectedEffort: "high",
    },
    {
      id: "cmp-7",
      prompt:
        "Полностью перепиши подсистему синхронизации по всему проекту и устрани корневую причину плавающего бага",
      hasContext: false,
      expectedTier: "complex",
      expectedModel: "gpt-6.2-astra",
      expectedEffort: "high",
    },

    // --- Short follow-ups with context (RU/EN) ---
    {
      id: "fol-1",
      prompt: "почему?",
      hasContext: true,
      expectedTier: "followup",
      expectedModel: "gpt-6.2-sol",
      expectedEffort: null,
    },
    {
      id: "fol-2",
      prompt: "продолжай",
      hasContext: true,
      expectedTier: "followup",
      expectedModel: "gpt-6.2-sol",
      expectedEffort: null,
    },
    {
      id: "fol-3",
      prompt: "подробнее",
      hasContext: true,
      expectedTier: "followup",
      expectedModel: "gpt-6.2-sol",
      expectedEffort: null,
    },
    {
      id: "fol-4",
      prompt: "why?",
      hasContext: true,
      expectedTier: "followup",
      expectedModel: "gpt-6.2-sol",
      expectedEffort: null,
    },
    {
      id: "fol-5",
      prompt: "continue",
      hasContext: true,
      expectedTier: "followup",
      expectedModel: "gpt-6.2-sol",
      expectedEffort: null,
    },
    {
      id: "fol-6",
      prompt: "elaborate",
      hasContext: true,
      expectedTier: "followup",
      expectedModel: "gpt-6.2-sol",
      expectedEffort: null,
    },
  ];

  for (const tc of cases) {
    it(`${tc.id}: "${tc.prompt.slice(0, 48)}" -> ${tc.expectedTier} (${tc.expectedModel})`, () => {
      const decision = resolveAutoRouterDecision({
        prompt: tc.prompt,
        providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER, OPENCODE_UNOFFICIAL_PROVIDER],
        currentSelection: MANUAL_SELECTION,
        hasExistingContext: tc.hasContext,
        enabled: true,
      });
      assert.equal(decision.tier, tc.expectedTier);
      assert.equal(decision.selection.model, tc.expectedModel);
      if (tc.expectedTier !== "followup") {
        assert.equal(decision.effort, tc.expectedEffort);
        assert.ok(decision.selection.model.toLowerCase().includes("hydrogen") === false);
        for (const opt of decision.selection.options ?? []) {
          assert.notEqual(String(opt.value).toLowerCase(), "ultra");
          assert.notEqual(String(opt.value).toLowerCase(), "max");
        }
      } else {
        assert.equal(decision.keptCurrent, true);
        // The fixture manually selected Ultra. Keep the model but never reuse its paid tier.
        assert.equal(decision.changedSelection, true);
        assert.equal(decision.effort, "high");
        assert.deepEqual(decision.selection.options, [{ id: "reasoningEffort", value: "high" }]);
      }
    });
  }
});

describe("T3 AutoRouter — policy, fallbacks, manual mode & thread scenarios", () => {
  it("falls back to GPT-6.2 Sol Medium when official Gemini Helium is unavailable", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "Write a React hook for debounced search input",
      providers: [CODEX_PROVIDER, OPENCODE_UNOFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "medium");
    assert.equal(decision.selection.instanceId, "codex");
    assert.equal(decision.selection.model, "gpt-6.2-sol");
    assert.equal(decision.effort, "medium");
    assert.equal(decision.usedFallback, true);
    assert.match(decision.reason, /Helium unavailable/i);
  });

  it("ignores unauthenticated official Gemini provider", () => {
    const unauthGemini: AutoRouterCatalogProvider = {
      ...GEMINI_OFFICIAL_PROVIDER,
      authStatus: "unauthenticated",
    };
    const decision = resolveAutoRouterDecision({
      prompt: "Implement pagination for the users API endpoint",
      providers: [CODEX_PROVIDER, unauthGemini],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.selection.model, "gpt-6.2-sol");
    assert.equal(decision.effort, "medium");
    assert.equal(decision.usedFallback, true);
  });

  it("never invents model IDs when target model is absent from catalog", () => {
    const withoutAstra: AutoRouterCatalogProvider = {
      ...CODEX_PROVIDER,
      models: [CODEX_PROVIDER.models[0]!],
    };
    const decision = resolveAutoRouterDecision({
      prompt: "Design a distributed consensus protocol with Raft failover",
      providers: [withoutAstra],
      currentSelection: {
        instanceId: "codex",
        driverKind: "codex",
        model: "gpt-6.2-sol",
        options: [{ id: "reasoningEffort", value: "medium" }],
      },
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "complex");
    assert.equal(decision.keptCurrent, true);
    assert.equal(decision.providerUnavailable, true);
    assert.equal(decision.selection.model, "gpt-6.2-sol");
    assert.equal(decision.changedSelection, false);
  });

  it("does not change anything when Auto mode is disabled (manual mode)", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "Спроектируй архитектуру распределённого кластера",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: false,
    });
    assert.equal(decision.changedSelection, false);
    assert.equal(decision.keptCurrent, true);
    assert.equal(decision.selection.model, MANUAL_SELECTION.model);
    assert.deepEqual(decision.selection.options, MANUAL_SELECTION.options);
  });

  it("treats 'почему?' in a NEW chat (no context) as simple, not followup", () => {
    const cls = classifyPromptComplexity("почему?", false);
    assert.equal(cls.tier, "simple");
    const decision = resolveAutoRouterDecision({
      prompt: "почему?",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: {
        instanceId: "codex",
        driverKind: "codex",
        model: "gpt-6.2-astra",
        options: [{ id: "reasoningEffort", value: "high" }],
      },
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "simple");
    assert.equal(decision.selection.model, "gemini-helium");
    assert.equal(decision.effort, "low");
    assert.equal(decision.usedFallback, true);
    assert.equal(decision.changedSelection, true);
  });

  it("keeps current model in an existing thread on short follow-up even when Astra is active", () => {
    const astraSelection: AutoRouterCurrentSelection = {
      instanceId: "codex",
      driverKind: "codex",
      model: "gpt-6.2-astra",
      options: [{ id: "reasoningEffort", value: "high" }],
    };
    const decision = resolveAutoRouterDecision({
      prompt: "продолжай",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: astraSelection,
      hasExistingContext: true,
      enabled: true,
    });
    assert.equal(decision.tier, "followup");
    assert.equal(decision.keptCurrent, true);
    assert.equal(decision.selection.model, "gpt-6.2-astra");
    assert.equal(decision.changedSelection, false);
  });

  it("respects lockedProvider when routing inside a provider-locked thread", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "Write a React hook for debounced search input",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: true,
      lockedProvider: "codex",
      enabled: true,
    });
    assert.equal(decision.selection.instanceId, "codex");
    assert.equal(decision.selection.model, "gpt-6.2-sol");
    assert.equal(decision.effort, "medium");
    assert.equal(decision.usedFallback, true);
  });

  it("never selects explicitly excluded Hydrogen even if listed first or only model", () => {
    assert.equal(isHydrogenModel({ slug: "gemini-4-hydrogen", name: "Gemini 4 Hydrogen" }), true);
    const hydrogenOnly: AutoRouterCatalogProvider = {
      ...GEMINI_OFFICIAL_PROVIDER,
      models: [GEMINI_OFFICIAL_PROVIDER.models[1]!],
    };
    const decision = resolveAutoRouterDecision({
      prompt: "Write a React hook for debounced search input",
      providers: [hydrogenOnly],
      currentSelection: { instanceId: "codex", driverKind: "codex", model: "gpt-6.2-sol" },
      hasExistingContext: false,
      enabled: true,
      config: { excludedKeywords: ['hydrogen'] },
    });
    assert.equal(decision.selection.model.includes("hydrogen"), false);
    assert.equal(decision.providerUnavailable, true);
  });

  it("never auto-selects ultra or max reasoning effort", () => {
    const modelWithOnlyManual = {
      slug: "custom-model",
      name: "Custom",
      capabilities: {
        optionDescriptors: [
          {
            id: "reasoningEffort",
            type: "select" as const,
            role: "reasoning" as const,
            options: [
              { id: "ultra", label: "Ultra" },
              { id: "max", label: "Max" },
            ],
          },
        ],
      },
    };
    const res = resolveSafeEffortOption(modelWithOnlyManual, "high");
    assert.equal(res.option, null);
    assert.equal(res.resolvedEffort, null);
  });

  it("does not drop unrelated provider options when staying on the same model", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "2 + 2",
      providers: [CODEX_PROVIDER],
      currentSelection: {
        instanceId: "codex",
        driverKind: "codex",
        model: "gpt-6-luna",
        options: [
          { id: "serviceTier", value: "fast" },
          { id: "reasoningEffort", value: "high" },
        ],
      },
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.selection.model, "gpt-6-luna");
    assert.equal(decision.effort, "low");
    assert.deepEqual(decision.selection.options, [
      { id: "serviceTier", value: "fast" },
      { id: "reasoningEffort", value: "low" },
    ]);
  });

  it("falls back from OpenCode Luna Low to Gemini Helium Low when OpenCode Luna is unavailable", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "2 + 2",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "simple");
    assert.equal(decision.selection.instanceId, "antigravity");
    assert.equal(decision.selection.model, "gemini-helium");
    assert.equal(decision.effort, "low");
    assert.equal(decision.usedFallback, true);
    assert.match(decision.reason, /Helium Low/i);
  });

  it("supports GPT-6.3 Astra from OpenCode and prefers non-Fast over Fast", () => {
    const openCodeWithAstra: AutoRouterCatalogProvider = {
      ...OPENCODE_UNOFFICIAL_PROVIDER,
      models: [
        {
          slug: "openai/gpt-6.3-astra-fast",
          name: "GPT-6.3 Astra Fast",
          isCustom: false,
          capabilities: {
            optionDescriptors: [
              {
                id: "variant",
                type: "select",
                role: "reasoning",
                options: [
                  { id: "low", label: "Low" },
                  { id: "medium", label: "Medium" },
                  { id: "high", label: "High" },
                  { id: "max", label: "Max" },
                ],
              },
            ],
          },
        },
        {
          slug: "openai/gpt-6.3-astra",
          name: "GPT-6.3 Astra",
          isCustom: false,
          capabilities: {
            optionDescriptors: [
              {
                id: "variant",
                type: "select",
                role: "reasoning",
                options: [
                  { id: "low", label: "Low" },
                  { id: "medium", label: "Medium" },
                  { id: "high", label: "High" },
                  { id: "max", label: "Max" },
                ],
              },
            ],
          },
        },
      ],
    };
    const decision = resolveAutoRouterDecision({
      prompt: "Спроектируй архитектуру распределённого кластера и проведи аудит безопасности",
      providers: [openCodeWithAstra],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "complex");
    assert.equal(decision.requiresApproval, true);
    assert.equal(decision.selection.model, "openai/gpt-6.3-astra");
    assert.equal(decision.effort, "high");
    const maxOpt = decision.approvalOptions.find((o) => o.id === "astra-ultra");
    assert.ok(maxOpt);
    assert.equal(maxOpt.effort, "max");
  });

  it("falls back from GPT-6 Luna to GPT-6.2 Sol Low when Luna is absent from catalog", () => {
    const noLunaCodex: AutoRouterCatalogProvider = {
      ...CODEX_PROVIDER,
      models: CODEX_PROVIDER.models.filter(
        (m) => m.slug !== "gpt-6-luna" && m.slug !== "gpt-5.6-luna",
      ),
    };
    const decision = resolveAutoRouterDecision({
      prompt: "2 + 2",
      providers: [noLunaCodex],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "simple");
    assert.equal(decision.selection.model, "gpt-6.2-sol");
    assert.equal(decision.effort, "low");
    assert.equal(decision.usedFallback, true);
    assert.match(decision.reason, /Luna.*unavailable/i);
  });

  it("understands learning questions about complex topics without escalating to Astra", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "Объясни на пальцах, что такое архитектура микросервисов?",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.intent, "learning");
    assert.equal(decision.tier, "simple");
    assert.equal(decision.requiresApproval, false);
    assert.equal(decision.selection.model, "gemini-helium");
    assert.equal(decision.effort, "low");
  });

  it("understands casual Russian performance/troubleshooting prompts", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "почему у меня лагает игра и выскакивает окно cmd",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "medium");
    assert.equal(decision.intent, "debug");
    assert.equal(decision.effort, "high");
    assert.equal(decision.selection.model, "gemini-helium");
    assert.match(decision.reason, /debugging|performance/i);
  });

  it("matches Helium inside official Antigravity even when name omits 'Gemini'", () => {
    const bareHeliumProvider: AutoRouterCatalogProvider = {
      ...GEMINI_OFFICIAL_PROVIDER,
      models: [
        {
          slug: "helium",
          name: "Helium",
          isCustom: false,
          capabilities: GEMINI_OFFICIAL_PROVIDER.models[0]!.capabilities,
        },
      ],
    };
    const decision = resolveAutoRouterDecision({
      prompt: "Напиши функцию debounce на TypeScript",
      providers: [CODEX_PROVIDER, bareHeliumProvider],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.selection.instanceId, "antigravity");
    assert.equal(decision.selection.model, "helium");
  });

  it("requires explicit user approval for complex queries and offers Ultra only if supported", () => {
    const decision = resolveAutoRouterDecision({
      prompt:
        "Спроектируй архитектуру распределённой очереди задач с отказоустойчивостью и миграцией БД без даунтайма",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "complex");
    assert.equal(decision.requiresApproval, true);
    assert.equal(decision.suggestUltra, true);
    // Automatic selection MUST still stay on High, never Ultra/Max!
    assert.equal(decision.effort, "high");
    const ids = decision.approvalOptions.map((o) => o.id);
    assert.ok(ids.includes("astra-ultra"));
    assert.ok(ids.includes("astra-high"));
    assert.ok(ids.includes("fallback-medium"));
    const ultraOpt = decision.approvalOptions.find((o) => o.id === "astra-ultra")!;
    assert.equal(ultraOpt.isRecommended, true);
    assert.deepEqual(ultraOpt.selection.options, [{ id: "reasoningEffort", value: "ultra" }]);
  });

  it("does not offer Astra Ultra when the catalog model lacks ultra/max option", () => {
    const noUltraCodex: AutoRouterCatalogProvider = {
      ...CODEX_PROVIDER,
      models: [
        ...CODEX_PROVIDER.models.filter((m) => m.slug !== "gpt-6.2-astra"),
        {
          ...CODEX_PROVIDER.models.find((m) => m.slug === "gpt-6.2-astra")!,
          capabilities: {
            optionDescriptors: [
              {
                id: "reasoningEffort",
                type: "select",
                role: "reasoning",
                options: [
                  { id: "low", label: "Low" },
                  { id: "medium", label: "Medium" },
                  { id: "high", label: "High" },
                ],
              },
            ],
          },
        },
      ],
    };
    const decision = resolveAutoRouterDecision({
      prompt: "Спроектируй архитектуру распределённого кластера и проведи аудит безопасности",
      providers: [noUltraCodex, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.requiresApproval, true);
    assert.equal(
      decision.approvalOptions.some((o) => o.id === "astra-ultra"),
      false,
    );
    assert.equal(decision.approvalOptions.find((o) => o.id === "astra-high")?.isRecommended, true);
  });

  it("detects cross-language full rewrite with multiple requirements as complex + suggestUltra", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "Перепиши мой виджет на Rust:\n- трей\n- автотема\n- лимиты\n- без мигающих cmd",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "complex");
    assert.equal(decision.requiresApproval, true);
    assert.match(decision.reason, /language rewrite/i);
  });

  it("offers Helium High / Extra approval when medium-high prompt hits official Helium with Extra", () => {
    const heliumWithExtra: AutoRouterCatalogProvider = {
      ...GEMINI_OFFICIAL_PROVIDER,
      models: [
        {
          slug: "gemini-helium",
          name: "Gemini Helium",
          shortName: "Gemini Helium",
          isCustom: false,
          capabilities: {
            optionDescriptors: [
              {
                id: "thought_level",
                type: "select",
                role: "reasoning",
                label: "Thinking Level",
                options: [
                  { id: "low", label: "Low" },
                  { id: "medium", label: "Medium" },
                  { id: "high", label: "High" },
                  { id: "extra", label: "Extra" },
                ],
              },
            ],
          },
        },
      ],
    };
    const decision = resolveAutoRouterDecision({
      prompt: "Помоги отладить ошибку в обработчике формы, при отправке падает TypeError",
      providers: [CODEX_PROVIDER, heliumWithExtra],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(decision.tier, "medium");
    assert.equal(decision.selection.model, "gemini-helium");
    // Auto MUST stay on High, never auto-pick Extra!
    assert.equal(decision.effort, "high");
    assert.equal(decision.requiresApproval, true);
    assert.deepEqual(
      decision.approvalOptions.map((o) => o.id),
      ["helium-extra", "helium-high", "fallback-medium"],
    );
    const extraOpt = decision.approvalOptions.find((o) => o.id === "helium-extra")!;
    assert.equal(extraOpt.effort, "extra");
    assert.equal(extraOpt.isRecommended, false);
    assert.equal(decision.approvalOptions.find((o) => o.id === "helium-high")?.isRecommended, true);
  });

  it("applies custom user keyword overrides for simple, medium, and complex tiers", () => {
    const simpleDecision = resolveAutoRouterDecision({
      prompt: "Сделай шпору по билету",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
      config: { simpleKeywords: ["шпору", "экзамен"] },
    });
    assert.equal(simpleDecision.tier, "simple");
    assert.equal(simpleDecision.selection.model, "openai/gpt-6-luna");
    assert.match(simpleDecision.reason, /custom rule/i);

    const complexDecision = resolveAutoRouterDecision({
      prompt: "мой диплом",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
      config: { complexKeywords: ["диплом"] },
    });
    assert.equal(complexDecision.tier, "complex");
    assert.equal(complexDecision.requiresApproval, true);
  });

  it("skips approval prompt when disabled in user settings while still never auto-selecting Ultra/Extra", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "Спроектируй архитектуру распределённой очереди задач с отказоустойчивостью",
      providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
      config: { askBeforeAstra: false },
    });
    assert.equal(decision.tier, "complex");
    assert.equal(decision.requiresApproval, false);
    assert.equal(decision.effort, "high");
  });

  it("bumps simple prompts to Helium Medium in long threads (10+ messages) while keeping follow-ups", () => {
    const longThreadSimple = resolveAutoRouterDecision({
      prompt: "2 + 2",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: true,
      messageCount: 12,
      enabled: true,
    });
    assert.equal(longThreadSimple.tier, "medium");
    assert.equal(longThreadSimple.selection.model, "gemini-helium");
    assert.equal(longThreadSimple.effort, "medium");
    assert.match(longThreadSimple.reason, /long thread/i);

    const longThreadFollowup = resolveAutoRouterDecision({
      prompt: "продолжай",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: true,
      messageCount: 12,
      enabled: true,
    });
    assert.equal(longThreadFollowup.tier, "followup");
    assert.equal(longThreadFollowup.keptCurrent, true);
  });

  it("bumps prompts with attachments/images up to Helium Medium instead of Luna Low", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "глянь скрин",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      attachmentCount: 1,
      enabled: true,
    });
    assert.equal(decision.tier, "medium");
    assert.equal(decision.selection.model, "gemini-helium");
    assert.equal(decision.effort, "medium");
    assert.match(decision.reason, /attachment/i);

    const emptyWithAttachment = resolveAutoRouterDecision({
      prompt: "",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: true,
      attachmentCount: 2,
      enabled: true,
    });
    assert.equal(emptyWithAttachment.tier, "medium");
    assert.equal(emptyWithAttachment.selection.model, "gemini-helium");
  });

  it("escalates step-by-step and asks approval before Extra or Astra", () => {
    const heliumWithExtra: AutoRouterCatalogProvider = {
      ...GEMINI_OFFICIAL_PROVIDER,
      models: [
        {
          slug: "gemini-helium",
          name: "Gemini Helium",
          shortName: "Helium",
          isCustom: false,
          capabilities: {
            optionDescriptors: [
              {
                id: "thought_level",
                type: "select",
                role: "reasoning",
                label: "Thinking Level",
                options: [
                  { id: "low", label: "Low" },
                  { id: "medium", label: "Medium" },
                  { id: "high", label: "High" },
                  { id: "extra", label: "Extra" },
                ],
              },
            ],
          },
        },
      ],
    };
    const fromLuna = resolveEscalateDecision({
      prompt: "test",
      runModel: "openai/gpt-6-luna",
      runEffort: "low",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, heliumWithExtra, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
    });
    assert.ok(fromLuna);
    assert.equal(fromLuna.selection.model, "gemini-helium");
    assert.equal(fromLuna.effort, "medium");
    assert.equal(fromLuna.requiresApproval, false);

    const fromHeliumMed = resolveEscalateDecision({
      prompt: "test",
      runModel: "gemini-helium",
      runEffort: "medium",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, heliumWithExtra, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
    });
    assert.ok(fromHeliumMed);
    assert.equal(fromHeliumMed.selection.model, "gemini-helium");
    assert.equal(fromHeliumMed.effort, "high");
    assert.equal(fromHeliumMed.requiresApproval, false);

    const fromHeliumHigh = resolveEscalateDecision({
      prompt: "test",
      runModel: "gemini-helium",
      runEffort: "high",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, heliumWithExtra, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
    });
    assert.ok(fromHeliumHigh);
    assert.equal(fromHeliumHigh.requiresApproval, true);
    assert.ok(fromHeliumHigh.approvalOptions.some((o) => o.id === "helium-extra"));
    assert.ok(fromHeliumHigh.approvalOptions.some((o) => o.id === "astra-high"));
  });

  it("builds a safe Helium Low retry option for provider errors", () => {
    const opt = resolveHeliumLowRetryOption(
      [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      MANUAL_SELECTION,
    );
    assert.ok(opt);
    assert.equal(opt.selection.model, "gemini-helium");
    assert.equal(opt.effort, "low");
  });

  it("keeps lastUsedSelection on short follow-up instead of jumping to stale picker model", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "1",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      // Stale bottom picker still stuck on Helium Medium
      currentSelection: {
        instanceId: "antigravity",
        driverKind: "antigravity",
        model: "gemini-helium",
        options: [{ id: "thought_level", value: "medium" }],
      },
      // Previous turn ("привет") actually ran on OpenCode GPT-6 Luna Low
      lastUsedSelection: {
        instanceId: "opencode",
        driverKind: "opencode",
        model: "openai/gpt-6-luna",
        options: [{ id: "variant", value: "low" }],
      },
      hasExistingContext: true,
      enabled: true,
    });
    assert.equal(decision.tier, "followup");
    assert.equal(decision.selection.model, "openai/gpt-6-luna");
    assert.equal(decision.effort, "low");
    assert.equal(decision.changedSelection, true);
  });

  it("works universally with a Claude-only catalog (Haiku / Sonnet / Opus)", () => {
    const claudeOnly: AutoRouterCatalogProvider = {
      instanceId: "claude",
      driverKind: "claude",
      displayName: "Claude",
      enabled: true,
      installed: true,
      status: "ready",
      isAvailable: true,
      authStatus: "authenticated",
      models: [
        {
          slug: "claude-haiku-4",
          name: "Claude Haiku 4",
          shortName: "Haiku",
          capabilities: {
            optionDescriptors: [
              { id: "effort", type: "select", role: "reasoning", options: STANDARD_EFFORTS },
            ],
          },
        },
        {
          slug: "claude-sonnet-4",
          name: "Claude Sonnet 4",
          shortName: "Sonnet",
          capabilities: {
            optionDescriptors: [
              { id: "effort", type: "select", role: "reasoning", options: STANDARD_EFFORTS },
            ],
          },
        },
        {
          slug: "claude-opus-4",
          name: "Claude Opus 4",
          shortName: "Opus",
          capabilities: {
            optionDescriptors: [
              { id: "effort", type: "select", role: "reasoning", options: STANDARD_EFFORTS },
            ],
          },
        },
      ],
    };
    const simple = resolveAutoRouterDecision({
      prompt: "2 + 2",
      providers: [claudeOnly],
      currentSelection: { instanceId: "claude", model: "claude-sonnet-4" },
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(simple.selection.model, "claude-haiku-4");
    assert.equal(simple.effort, "low");

    const medium = resolveAutoRouterDecision({
      prompt: "Напиши функцию debounce на TypeScript",
      providers: [claudeOnly],
      currentSelection: { instanceId: "claude", model: "claude-haiku-4" },
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(medium.selection.model, "claude-sonnet-4");
    assert.equal(medium.effort, "medium");

    const complex = resolveAutoRouterDecision({
      prompt: "Спроектируй архитектуру распределённой очереди задач",
      providers: [claudeOnly],
      currentSelection: { instanceId: "claude", model: "claude-sonnet-4" },
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(complex.selection.model, "claude-opus-4");
    assert.equal(complex.requiresApproval, true);
    assert.match(complex.approvalTitle ?? "", /Opus/);
  });

  it("respects explicit user slot overrides and custom excludedKeywords", () => {
    const decision = resolveAutoRouterDecision({
      prompt: "2 + 2",
      providers: [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      currentSelection: MANUAL_SELECTION,
      hasExistingContext: false,
      enabled: true,
      config: {
        simpleSlot: { instanceId: "codex", model: "gpt-6.2-sol" },
      },
    });
    assert.equal(decision.selection.model, "gpt-6.2-sol");
    assert.equal(decision.effort, "low");

    const excludedRetry = resolveHeliumLowRetryOption(
      [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER],
      { instanceId: "opencode", model: "openai/gpt-6-luna" },
      null,
      { excludedKeywords: ["hydrogen", "helium"] },
    );
    assert.ok(excludedRetry);
    assert.notEqual(excludedRetry.selection.model, "gemini-helium");
  });

  it("works cleanly even with a single model connected by switching effort level", () => {
    const singleProvider: AutoRouterCatalogProvider = {
      instanceId: "ollama",
      driverKind: "ollama",
      displayName: "Ollama",
      enabled: true,
      installed: true,
      status: "ready",
      isAvailable: true,
      authStatus: "authenticated",
      models: [
        {
          slug: "local-coder",
          name: "Local Coder",
          capabilities: {
            optionDescriptors: [
              { id: "effort", type: "select", role: "reasoning", options: STANDARD_EFFORTS },
            ],
          },
        },
      ],
    };
    const simple = resolveAutoRouterDecision({
      prompt: "привет",
      providers: [singleProvider],
      currentSelection: { instanceId: "ollama", model: "local-coder" },
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(simple.selection.model, "local-coder");
    assert.equal(simple.effort, "low");

    const med = resolveAutoRouterDecision({
      prompt: "Напиши функцию debounce на TypeScript",
      providers: [singleProvider],
      currentSelection: { instanceId: "ollama", model: "local-coder" },
      hasExistingContext: false,
      enabled: true,
    });
    assert.equal(med.selection.model, "local-coder");
    assert.equal(med.effort, "medium");
  });
});

describe("Routing safety", () => {
  const providers = [OPENCODE_UNOFFICIAL_PROVIDER, GEMINI_OFFICIAL_PROVIDER, CODEX_PROVIDER];
  const base = {
    providers,
    currentSelection: MANUAL_SELECTION,
    enabled: true,
    hasExistingContext: true,
  };
  for (const value of ["extra", "xhigh", "max", "ultra"]) {
    it("does not inherit " + value + " from a previous run", () => {
      const result = resolveAutoRouterDecision({
        ...base,
        prompt: "continue",
        lastUsedSelection: {
          ...MANUAL_SELECTION,
          options: [
            { id: "reasoningEffort", value },
            { id: "tools", value: true },
          ],
        },
      });
      assert.equal(result.effort, "high");
      assert.deepEqual(result.selection.options, [
        { id: "tools", value: true },
        { id: "reasoningEffort", value: "high" },
      ]);
    });
  }
  it("does not leak excluded models through Boost, Saver, follow-ups or Retry", () => {
    const config = { excludedKeywords: ["helium", "sol", "hydrogen"] };
    const boost = resolveEscalateDecision({
      ...base,
      config,
      prompt: "test",
      runModel: "gpt-6-luna",
    });
    const retry = resolveHeliumLowRetryOption(providers, MANUAL_SELECTION, null, config);
    const complex = resolveAutoRouterDecision({
      ...base,
      config,
      prompt: "Design a distributed system",
    });
    assert.ok(complex.requiresApproval);
    for (const option of [boost, retry, ...complex.approvalOptions]) {
      if (option) assert.doesNotMatch(option.selection.model, /helium|sol|hydrogen/);
    }
    const followup = resolveAutoRouterDecision({ ...base, config, prompt: "why?" });
    assert.equal(followup.providerUnavailable, true);
    assert.equal(canRouteTo(providers, MANUAL_SELECTION, null, config, true), false);
  });
  it("uses the configured medium slot on Boost", () => {
    const result = resolveEscalateDecision({
      ...base,
      runModel: "gpt-6-luna",
      prompt: "test",
      config: { mediumSlot: { instanceId: "codex", model: "gpt-6.2-sol" } },
    });
    assert.equal(result?.selection.model, "gpt-6.2-sol");
  });
  it("supports Boost in a Claude-only catalog", () => {
    const result = resolveEscalateDecision({
      ...base,
      runModel: "claude-haiku",
      prompt: "test",
      providers: [
        {
          ...CODEX_PROVIDER,
          driverKind: "claude",
          instanceId: "claude",
          models: [{ slug: "claude-sonnet", name: "Sonnet" }],
        },
      ],
    });
    assert.equal(result?.selection.model, "claude-sonnet");
  });
  it("respects authentication and provider locks at dispatch", () => {
    assert.equal(
      canRouteTo(
        [{ ...CODEX_PROVIDER, authStatus: "unauthenticated" }],
        MANUAL_SELECTION,
        null,
        {},
        true,
      ),
      false,
    );
    assert.equal(canRouteTo(providers, MANUAL_SELECTION, "claude", {}, true), false);
    assert.equal(canRouteTo(providers, MANUAL_SELECTION, null), false);
    assert.equal(canRouteTo(providers, MANUAL_SELECTION, null, {}, true), true);
  });
  it("does not silently use a flagship as a light fallback", () => {
    const result = resolveAutoRouterDecision({
      ...base,
      prompt: "2+2",
      providers: [{ ...CODEX_PROVIDER, models: [CODEX_PROVIDER.models[3]!] }],
    });
    assert.equal(result.providerUnavailable, true);
  });
  it("takes attachments into account in an existing chat", () => {
    const result = resolveAutoRouterDecision({
      ...base,
      prompt: "глянь скрин",
      attachmentCount: 1,
    });
    assert.equal(result.tier, "medium");
  });
  it("avoids a second automatic attempt on the failed provider when possible", () => {
    const option = resolveHeliumLowRetryOption(providers, {
      instanceId: "antigravity",
      model: "gemini-helium",
    });
    assert.ok(option);
    assert.notEqual(option.selection.instanceId, "antigravity");
  });
  it("does not accept an implicit manual-only default", () => {
    const catalog = [
      {
        ...CODEX_PROVIDER,
        models: [
          {
            slug: "model",
            name: "model",
            capabilities: {
              optionDescriptors: [
                {
                  id: "effort",
                  type: "select" as const,
                  options: [
                    { id: "max", label: "Max", isDefault: true },
                    { id: "high", label: "High" },
                  ],
                },
              ],
            },
          },
        ],
      },
    ];
    const selection = { instanceId: "codex", model: "model" };
    assert.equal(canRouteTo(catalog, selection, null), false);
    assert.equal(
      canRouteTo(catalog, { ...selection, options: [{ id: "effort", value: "high" }] }, null),
      true,
    );
  });
  it("recognizes Cyrillic word boundaries", () => {
    assert.equal(
      classifyPromptComplexity("Что такое архитектура микросервисов?", false).tier,
      "simple",
    );
    assert.equal(classifyPromptComplexity("Переведи hello", true).intent, "lookup");
  });
});

describe("local topic classification", () => {
  const raft = { text: "Design a distributed consensus protocol with Raft failover" };
  const icon = { text: "Fix a typo in the lavender label" };
  const cfg = {
    complexKeywords: ["quasar"],
    mediumKeywords: ["mangrove"],
    simpleKeywords: ["marigold"],
  };
  type Turn = { text: string; runId?: string; boostSource?: string };
  const boostHistory = [
    { ...icon, runId: "A" },
    { text: "continue", runId: "A2" },
    { text: "what is celery?" },
    { text: "continue", boostSource: "A2" },
  ];
  const scenarios: Array<[string, Turn[], string, string]> = [
    ["English continuation", [raft], "continue", "complex"],
    ["Russian continuation", [raft], "продолжай", "complex"],
    ["punctuation", [raft], "Continue!", "complex"],
    ["simple continuation", [icon], "continue", "simple"],
    ["medium continuation", [{ text: "mangrove parser" }], "go on", "medium"],
    ["resume an older English subject", [raft, icon], "back to Raft", "complex"],
    ["resume an older Russian subject", [raft, icon], "вернёмся к Raft", "complex"],
    ["named short follow-up", [raft, icon], "Raft?", "complex"],
    ["focus follows return", [raft, icon, { text: "back to raft" }], "next", "complex"],
    ["focus follows switch", [raft, icon], "next", "simple"],
    ["explicit English reset", [raft], "new topic: fix a typo in Raft", "simple"],
    ["explicit Russian reset", [raft], "другая тема: исправь опечатку", "simple"],
    ["reset without a shared term", [raft], "what is lavender?", "simple"],
    ["new difficult request", [icon], raft.text, "complex"],
    ["Boost returns to its source run", boostHistory, "continue", "complex"],
    ["Boost leaves intervening topic alone", boostHistory, "back to celery", "simple"],
    [
      "Boost after resuming",
      [...boostHistory, { text: "back to celery" }],
      "back to lavender",
      "complex",
    ],
    ["plain replay has no Boost", [icon, icon], "continue", "simple"],
    ["unknown return", [raft, icon], "back to zeppelin", "followup"],
    ["ambiguous ordinal", [raft, icon], "а второй?", "followup"],
    ["unknown short reference", [raft], "that one", "followup"],
    ["missing visible message", [raft, { text: "" }], "continue", "followup"],
    ["missing antecedent", [], "continue", "followup"],
    ["user keyword has precedence", [raft], "marigold Raft", "simple"],
    [
      "equal evidence",
      [{ text: "quasar oak" }, { text: "new topic: mangrove oak" }],
      "back to oak",
      "followup",
    ],
    [
      "weak overlap scales contribution",
      [{ text: "quasar oak birch sprout grass" }],
      "oak birch kiwi mango pear",
      "medium",
    ],
    [
      "old turns expire",
      [raft, ...Array.from({ length: 20 }, (_, i) => ({ text: "new topic: marigold " + i }))],
      "back to Raft",
      "followup",
    ],
  ];
  for (const [name, turns, prompt, tier] of scenarios)
    it(name, () => {
      assert.equal(classifyWithRecentTopics(prompt, turns, cfg).tier, tier);
    });
  const input = {
    enabled: true,
    providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER],
    currentSelection: MANUAL_SELECTION,
    lastUsedSelection: { instanceId: "other", model: "other" },
    hasExistingContext: true,
    recentTurns: [raft, icon],
    prompt: "а второй?",
  };
  it("manual mode keeps the exact choices", () => {
    const result = resolveAutoRouterDecision({ ...input, enabled: false });
    assert.equal(result.selection.model, MANUAL_SELECTION.model);
    assert.deepEqual(result.selection.options, MANUAL_SELECTION.options);
  });
  it("uncertainty keeps the current model even when the last run differs", () => {
    const result = resolveAutoRouterDecision({
      ...input,
      lastUsedSelection: { instanceId: "codex", model: "gpt-6-luna" },
    });
    assert.equal(result.selection.model, MANUAL_SELECTION.model);
    assert.ok(!result.providerUnavailable);
  });
  it("uncertainty caps manual-only effort for automatic use", () => {
    const result = resolveAutoRouterDecision(input);
    assert.ok(result.selection.options?.some((o) => o.id === "reasoningEffort" && o.value === "high"));
  });
});


describe("explicit definition versus project-context follow-ups", () => {
  const raft = {text: "Design a distributed consensus protocol with Raft failover"};
  const icon = {text: "Fix a typo in the lavender label"};
  it("does not burn flagship quota on a standalone definition of a previously mentioned term", () => {
    assert.equal(classifyWithRecentTopics("what is Raft?", [raft]).tier, "simple");
    assert.equal(classifyWithRecentTopics("what is failover?", [raft]).tier, "simple");
    assert.equal(classifyWithRecentTopics("что такое Raft?", [raft]).tier, "simple");
  });
  it("recognizes an explicit project reference even if phrased as a definition", () => {
    assert.equal(classifyWithRecentTopics("what is Raft in our design?", [raft]).tier, "complex");
    assert.equal(classifyWithRecentTopics("what is Raft in our design?", [raft, icon]).tier, "complex");
    assert.equal(classifyWithRecentTopics("что такое Raft в нашей архитектуре?", [raft]).tier, "complex");
  });
  it("does not invent context when the project reference has no matching topic", () => {
    assert.equal(classifyWithRecentTopics("what is Redis in our design?", [raft]).tier, "followup");
  });
  it("keeps a bare named reference and explicit older-topic return available", () => {
    assert.equal(classifyWithRecentTopics("Raft?", [raft, icon]).tier, "complex");
    assert.equal(classifyWithRecentTopics("back to Raft", [raft, icon]).tier, "complex");
  });
  it("does not demote complex new implementation requests", () => {
    assert.equal(classifyWithRecentTopics("how to implement Raft?", [raft]).tier, "complex");
  });
});


describe("referential implementation continuation", () => {
  const raft = {text: "Design a distributed consensus protocol with Raft failover"};
  it("preserves the difficulty of an explicit implementation continuation", () => {
    assert.equal(classifyWithRecentTopics("now implement it", [raft]).tier, "complex");
    assert.equal(classifyWithRecentTopics("теперь реализуй это", [raft]).tier, "complex");
  });
  it("does not turn a new unrelated request into the previous task", () => {
    assert.equal(classifyWithRecentTopics("new topic: fix a typo in Raft", [raft]).tier, "simple");
  });
});

describe("Configured tier fallback explanation", () => {
  const simpleSlot = {instanceId:"custom-codex",model:"gpt-6.2-sol"};
  const request = {
    enabled: true, prompt:"2+2", hasExistingContext:false, currentSelection: MANUAL_SELECTION,
    providers: [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER, OPENCODE_UNOFFICIAL_PROVIDER],
    config: { simpleSlot },
  };
  it("explains rather than silently ignoring a missing instance", () => {
    const decision = resolveAutoRouterDecision(request);
    assert.equal(decision.usedFallback, true);
    assert.match(decision.reason, /configured model: provider missing/);
    assert.notEqual(decision.selection.instanceId, simpleSlot.instanceId);
  });
  it("resolves exact instance even when two providers share labels and models", () => {
    const custom = {...CODEX_PROVIDER,instanceId:simpleSlot.instanceId};
    const decision = resolveAutoRouterDecision({...request,providers:[...request.providers,custom]});
    assert.equal(decision.selection.instanceId, simpleSlot.instanceId);
    assert.equal(decision.selection.model, simpleSlot.model);
    assert.doesNotMatch(decision.reason, /configured model:/);
  });
  it("distinguishes exclusions from missing models or a disabled provider", () => {
    const custom = {...CODEX_PROVIDER,instanceId:simpleSlot.instanceId};
    assert.equal(configuredSlotIssue([custom],simpleSlot,null,["sol"]), "model excluded");
    assert.equal(configuredSlotIssue([custom],{...simpleSlot,model:"not-found"},null,[]), "model missing");
    assert.equal(configuredSlotIssue([{...custom,enabled:false}],simpleSlot,null,[]), "provider unavailable");
    assert.equal(configuredSlotIssue([custom],simpleSlot,"antigravity",[]), "provider locked");
    const decision = resolveAutoRouterDecision({...request,providers:[...request.providers,custom],config:{simpleSlot,excludedKeywords:["sol"]}});
    assert.match(decision.reason,/configured model: model excluded/);
    assert.notEqual(decision.selection.model,simpleSlot.model);
  });
  it("reports missing sub-provider separately", () => {
    const custom = {...CODEX_PROVIDER,instanceId:simpleSlot.instanceId,subProviders:[{name:"other"}],
      models:CODEX_PROVIDER.models.map(m=>({...m,subProvider:"missing"}))};
    assert.equal(configuredSlotIssue([custom],simpleSlot,null,[]), "sub-provider unavailable");
  });
  it("does not claim a replacement if there is no eligible model", () => {
    const decision = resolveAutoRouterDecision({...request,providers:[]});
    assert.equal(decision.providerUnavailable,true);
    assert.match(decision.reason,/configured model: provider missing/);
  });
  it("does not report missing presets in manual mode", () => {
    const decision = resolveAutoRouterDecision({...request,enabled:false});
    assert.doesNotMatch(decision.reason,/configured model:/);
  });
});

describe("Research-based economy profile",()=>{
  const ready:AutoRouterCatalogProvider={
    ...CODEX_PROVIDER, authLabel:"ChatGPT Plus Subscription",
    models:[
      ...CODEX_PROVIDER.models,
      {...CODEX_PROVIDER.models[3]!,slug:"gpt-6.3-astra",name:"GPT-6.3 Astra",shortName:"GPT-6.3 Astra"},
      {...CODEX_PROVIDER.models[3]!,slug:"gpt-6.1-terra",name:"GPT-6.1 Terra",shortName:"GPT-6.1 Terra"},
    ]
  };
  const input={enabled:true,prompt:"18 × 7",providers:[ready],currentSelection:MANUAL_SELECTION,hasExistingContext:false};
  it("uses Luna Low for a genuinely trivial task",()=>{
    const r=resolveAutoRouterDecision(input);
    assert.equal(r.selection.model,"gpt-6-luna");
    assert.equal(r.effort,"low");
    assert.match(r.reason,/economy profile/);
  });
  it("uses 6.3 Astra High instead of 6.2 for architecture with approval",()=>{
    const r=resolveAutoRouterDecision({...input,prompt:"Design a distributed consensus protocol with Raft failover"});
    assert.equal(r.selection.model,"gpt-6.3-astra");
    assert.equal(r.effort,"high");
    assert.equal(r.requiresApproval,true);
    assert.ok(r.approvalOptions.some(o=>o.isRecommended && o.selection.model==="gpt-6.3-astra"));
  });
  it("does not override a specified slot",()=>{
    const r=resolveAutoRouterDecision({...input,config:{simpleSlot:{instanceId:"codex",model:"gpt-6.2-sol"}}});
    assert.equal(r.selection.model,"gpt-6.2-sol");
    assert.doesNotMatch(r.reason,/economy profile/);
  });
  it("does not apply Plus cost estimates to unknown auth, custom endpoints, or opt-out",()=>{
    for(const provider of [{...ready,authLabel:undefined},{...ready,hasCustomEndpoint:true},{...ready,authStatus:"unknown"}]){
      const r=resolveAutoRouterDecision({...input,providers:[provider]});
      assert.doesNotMatch(r.reason,/economy profile/);
    }
    assert.doesNotMatch(resolveAutoRouterDecision({...input,config:{economicProfile:false}}).reason,/economy profile/);
  });
  it("never substitutes a model excluded from the available catalog",()=>{
    const r=resolveAutoRouterDecision({...input,prompt:"Design a distributed consensus protocol with Raft failover",config:{excludedKeywords:["6.3"]}});
    assert.notEqual(r.selection.model,"gpt-6.3-astra");
  });
  it("keeps Fast/manual speed outside quota optimization",()=>{
    const r=resolveAutoRouterDecision({...input,currentSelection:{...MANUAL_SELECTION,options:[{id:"speed",value:"fast"}]}});
    assert.doesNotMatch(r.reason,/economy profile/);
  });
});

describe("Helium quality profile",()=>{
  it("keeps Helium Medium for routine implementation without extrapolating subscription cost",()=>{
    const r=resolveAutoRouterDecision({enabled:true,prompt:"Write a Python function that reads CSV and validates rows",providers:[GEMINI_OFFICIAL_PROVIDER],currentSelection:MANUAL_SELECTION,hasExistingContext:false});
    assert.equal(r.selection.model,"gemini-helium");
    assert.equal(r.tier,"medium");
    assert.equal(r.effort,"medium");
    assert.match(r.reason,/economy profile/);
  });
  it("leaves a manual medium slot and opt-out alone",()=>{
    const req={enabled:true,prompt:"Write a Python function that reads CSV and validates rows",providers:[GEMINI_OFFICIAL_PROVIDER],currentSelection:MANUAL_SELECTION,hasExistingContext:false};
    for(const config of [{economicProfile:false},{mediumSlot:{instanceId:"antigravity",model:"gemini-helium"}}]){
      const r=resolveAutoRouterDecision({...req,config});
      assert.doesNotMatch(r.reason,/economy profile/);
    }
  });
});

describe("Shared Gemini profile registry",()=>{
  const base=GEMINI_OFFICIAL_PROVIDER.models[0]!;
  const provider:AutoRouterCatalogProvider={...GEMINI_OFFICIAL_PROVIDER,models:[
    base,
    {...base,slug:"gemini-4-hydrogen",name:"Gemini Hydrogen",shortName:"Hydrogen"},
    {...base,slug:"gemini-4-neon",name:"Gemini Neon",shortName:"Neon"},
    {...base,slug:"gemini-4-carbon",name:"Gemini Carbon",shortName:"Carbon"},
    {...base,slug:"some-unknown",name:"Unknown Fast Model",shortName:"Unknown"},
  ]};
  const req={enabled:true,prompt:"Write a Python function that reads CSV and validates rows",providers:[provider],currentSelection:MANUAL_SELECTION,hasExistingContext:false,lockedProvider:"antigravity"};
  it("chooses the cheaper sufficient Helium on routine code, not costly Hydrogen or flagship",()=>{
    const r=resolveAutoRouterDecision(req);
    assert.equal(r.selection.model,"gemini-helium");
    assert.equal(r.effort,"medium");
    assert.match(r.reason,/economy profile/);
  });
  it("for a complex coding task on the Gemini pool prefers Neon High to equal-index expensive Carbon",()=>{
    const r=resolveAutoRouterDecision({...req,prompt:"Design a distributed consensus protocol with Raft failover"});
    assert.equal(r.selection.model,"gemini-4-neon");
    assert.equal(r.effort,"high");
    assert.equal(r.requiresApproval,true);
    assert.ok(r.approvalOptions.some(o=>o.selection.model==="gemini-4-neon"));
  });
  it("does not override explicit Hydrogen selection when the user has removed its exclusion",()=>{
    const r=resolveAutoRouterDecision({...req,config:{excludedKeywords:[],mediumSlot:{instanceId:"antigravity",model:"gemini-4-hydrogen"}}});
    assert.equal(r.selection.model,"gemini-4-hydrogen");
    assert.doesNotMatch(r.reason,/economy profile/);
  });
  it("does not rank across two different providers or guess custom endpoints",()=>{
    const r=resolveAutoRouterDecision({...req,providers:[{...provider,hasCustomEndpoint:true}]});
    assert.doesNotMatch(r.reason,/economy profile/);
    const r2=resolveAutoRouterDecision({...req,providers:[provider,CODEX_PROVIDER]});
    assert.equal(r2.selection.instanceId,"antigravity");
  });
});

describe("Restricted Antigravity catalog", () => {
  const provider = GEMINI_OFFICIAL_PROVIDER;
  const unavailable = { instanceId: "antigravity", model: "gemini-4-neon" };
  const input = {
    enabled: true,
    prompt: "Design a distributed consensus protocol with Raft failover",
    providers: [provider],
    currentSelection: MANUAL_SELECTION,
    hasExistingContext: false,
    lockedProvider: "antigravity",
  };
  it("does not recommend or offer approval for Neon or Carbon when absent", () => {
    const result = resolveAutoRouterDecision(input);
    assert.equal(result.selection.model, "gemini-helium");
    assert.equal(result.effort, "high");
    assert.ok(result.approvalOptions.length > 0);
    assert.ok(result.approvalOptions.every(option => option.selection.model === "gemini-helium"));
    assert.equal(canRouteTo([provider], unavailable, "antigravity"), false);
  });
  it("falls back from a saved unavailable complex slot without offering it", () => {
    const result = resolveAutoRouterDecision({ ...input, config: { complexSlot: unavailable } });
    assert.equal(result.selection.model, "gemini-helium");
    assert.ok(result.approvalOptions.every(option => option.selection.model === "gemini-helium"));
    assert.equal(configuredSlotIssue([provider], unavailable, "antigravity", []), "model missing");
  });
  it("does not reuse a removed model when the user asks a contextual follow-up", () => {
    const result = resolveAutoRouterDecision({ ...input, prompt: "Now implement it", hasExistingContext: true,
      lastUsedSelection: { ...unavailable, driverKind: "antigravity" }, messageCount: 6 });
    assert.notEqual(result.selection.model, unavailable.model);
    assert.ok(result.approvalOptions.every(option => option.selection.model !== unavailable.model));
  });
});
describe("Universal defaults", () => {
  it("does not exclude Hydrogen for a new user when it is the only available model", () => {
    const provider = {...GEMINI_OFFICIAL_PROVIDER, models: [GEMINI_OFFICIAL_PROVIDER.models[1]!]};
    const result = resolveAutoRouterDecision({enabled:true,prompt:"Write a React hook for debounced search input",
      providers:[provider],currentSelection:MANUAL_SELECTION,hasExistingContext:false});
    assert.equal(result.selection.model,"gemini-4-hydrogen");
    assert.equal(result.providerUnavailable,false);
  });
});
describe("Operation before topic", () => {
  const cases: ReadonlyArray<readonly [string, "simple" | "medium" | "complex"]> = [
    ["Сколько букв в слове архитектура?", "simple"],
    ["Скоько букв в слове архитектура", "simple"],
    ["Посчитай символы в строке «distributed consensus».", "simple"],
    ["Сколько символов в выражении «модель отказоустойчивой архитектуры»?", "simple"],
    ["Count the letters in distributed consensus.", "simple"],
    ["Write «deadlock» in uppercase.", "simple"],
    ["Запиши «отказоустойчивая архитектура» заглавными буквами.", "simple"],
    ["Как сохранить две версии файла на ноутбуке?", "simple"],
    ["How can I save two versions of a Word document on my laptop?", "simple"],
    ["Что такое распределённая система?", "simple"],
    ["Два устройства изменили один файл без интернета. Как сохранить обе версии после их подключения?", "medium"],
    ["На одном устройстве файл удалили, на другом отредактировали. Как их синхронизировать?", "medium"],
    ["Two editors changed the same document independently. How can we merge their changes?", "medium"],
    ["Кратко: как гарантировать, что два клиента не перезапишут данные друг друга?", "medium"],
    ["После сбоя записи клиент отправляет тот же платёж повторно. Как избежать двойного списания?", "medium"],
    ["Посчитай 2+2, затем спроектируй архитектуру приложения с разрешением конфликтов.", "complex"],
    ["Count the letters in 'architecture', then design a distributed system.", "complex"],
    ["How many characters are in the word architecture? Design a fault-tolerant service too.", "complex"],
  ];
  for (const [prompt, tier] of cases) {
    it(prompt, () => assert.equal(classifyPromptComplexity(prompt, false).tier, tier));
  }
  it("keeps the user's deliberate keyword override ahead of an operation frame", () => {
    assert.equal(classifyPromptComplexity("Сколько букв в слове архитектура?", false, {complexKeywords:["архитектура"]}).tier, "complex");
  });
  it("does not inherit architecture complexity for a standalone literal operand", () => {
    const r = classifyWithRecentTopics("Count the letters in distributed consensus.", [
      { text: "Design a distributed consensus protocol with Raft failover" },
    ]);
    assert.equal(r.tier, "simple");
  });
});

describe("Timeout recovery intent", () => {
  it("recognizes idempotency risk when a timeout occurs after committing an order", () => {
    const result = classifyPromptComplexity("How can I prevent duplicate orders when a request times out after an order was committed?", false);
    assert.notEqual(result.tier, "simple");
  });
  it("does not elevate a routine duplication question without a partial failure", () => {
    assert.equal(classifyPromptComplexity("How do I prevent duplicate contacts on my phone?", false).tier, "simple");
  });
});
describe("guarded live V3 preview and dispatch policy", () => {
  const clock = "Смена начинается в 9:00 и длится 8 часов. Когда она закончится?";
  const planning = "Разработай алгоритм распределения 30 сотрудников по трём сменам на месяц с учётом отпусков и переработок";
  const config = {learnedRoutingBeta:true, askBeforeAstra:false};
  const providers = [CODEX_PROVIDER, GEMINI_OFFICIAL_PROVIDER, OPENCODE_UNOFFICIAL_PROVIDER];
  function route(prompt:string, changes:Partial<AutoRouterInput>={}) {
    return resolveAutoRouterDecision({enabled:true, currentSelection:MANUAL_SELECTION, hasExistingContext:false,
      prompt,providers,config,betaReceipt:{text:prompt.trim(),estimate:inferAutoRouterLearnedV3(prompt)},...changes});
  }
  it("uses the frozen predictor, not the length of repeated clock questions (RU and EN)",()=>{
    for (const q of [clock,"A shift starts at 9:00 and lasts 8 hours. When does it end?"]) {
      assert.equal(route(q).tier,"simple");
      assert.equal(route(q.repeat(10)).tier,"simple");
      assert.match(route(q.repeat(10)).reason,/V3: bounded operation/);
    }
  });
  it("the actual resolver requests approval for V3 upgrades even if normal flagship auto-approval is allowed",()=>{
    const chosen=route(planning);
    assert.equal(chosen.tier,"complex"); assert.ok(chosen.requiresApproval);
    assert.equal(chosen.suggestUltra,false);
    assert.ok(chosen.approvalOptions.length>0);
    assert.ok(!chosen.selection.options?.some(o=>["ultra","max","extra"].includes(String(o.value))));
  });
  it("negated design + translation only is bounded; a trailing design request is not",()=>{
    const q="Архитектуру не проектируй. Напиши только английский перевод слова «сбой».";
    assert.equal(route(q).tier,"simple");
    const q2=q+" Затем спроектируй архитектуру приложения с разрешением конфликтов.";
    assert.equal(route(q2,{betaReceipt:{text:q2,estimate:{tier:"simple",copies:1,accepted:true,decision:"learned"}}}).tier,"complex");
  });
  it("stale, unavailable, opted-out, contextual, attached or manual inputs use the same policy as rules",()=>{
    const old=(x:Partial<AutoRouterInput>)=>route(planning,{...x,betaReceipt:undefined});
    for(const x of [{config:{}},{betaReceipt:undefined},{betaReceipt:{text:"other",estimate:inferAutoRouterLearnedV3(planning)}},
      {enabled:false},{attachmentCount:1},{hasExistingContext:true},{recentTurns:[{text:"prior"}]},{messageCount:1}]) {
      assert.deepEqual(route(planning,x),old(x));
    }
    const turn="Continue."; const ctx={hasExistingContext:true,recentTurns:[{text:planning}],messageCount:1};
    assert.deepEqual(route(turn,ctx),route(turn,{...ctx,betaReceipt:undefined}));
  });
  it("custom rules, slots, catalog exclusions and provider availability remain binding",()=>{
    assert.equal(route(planning,{config:{...config,simpleKeywords:["30"]}}).tier,"simple");
    assert.equal(route(planning,{config:{...config,mediumKeywords:["30"]}}).tier,"medium");
    assert.equal(route(planning,{providers:[]}).providerUnavailable,true);
    const safe=route(planning,{config:{...config,excludedKeywords:["astra"]}});
    if(!safe.providerUnavailable) {
      assert.ok(!/astra/i.test(safe.selection.model));
      assert.ok(safe.approvalOptions.every(o=>!/astra/i.test(o.selection.model)));
    }
    const locked=route(planning,{lockedProvider:"codex"});
    if(!locked.providerUnavailable)assert.equal(locked.selection.instanceId,"codex");
  });
  it("only the exact rendered draft can contribute the same receipt to send",()=>{
    const a={}, b={}; const old=route(planning,{betaReceipt:undefined});
    assert.deepEqual(route(planning,{betaReceipt:readBetaReceipt(a,planning)}),old);
    storeBetaReceipt(a,planning,inferAutoRouterLearnedV3(planning));
    const atClick=readBetaReceipt(a,planning);
    assert.deepEqual(route(planning,{betaReceipt:atClick}),route(planning));
    assert.equal(readBetaReceipt(b,planning),undefined);assert.equal(readBetaReceipt(a,planning+"?"),undefined);
    clearBetaReceipt(a);assert.equal(readBetaReceipt(a,planning),undefined);
  });
});

describe("opt-in contextual work estimate",()=>{
 const config={learnedRoutingBeta:true,askBeforeAstra:false};
 const providers=[CODEX_PROVIDER,GEMINI_OFFICIAL_PROVIDER,OPENCODE_UNOFFICIAL_PROVIDER];
 const schedule="Разработай алгоритм распределения 30 сотрудников по трём сменам на месяц с учётом отпусков и переработок";
 const english="Design a monthly staffing algorithm with shift constraints, vacations, minimum rest and overtime.";
 const review="Теперь проверь все граничные случаи, конфликты и восстановление после сбоя.";
 const easy="Write a short café notice that says we open tomorrow.";
 function route(prompt:string, turns:readonly {text:string}[], overrides:Partial<AutoRouterInput>={}) {
   const messages=turns.length*2, plan=contextPlan(prompt,turns,messages);
   return resolveAutoRouterDecision({enabled:true,providers,currentSelection:MANUAL_SELECTION,config,
     hasExistingContext:true,messageCount:messages,recentTurns:turns,prompt,
     betaReceipt:plan?{text:prompt.trim(),estimate:inferAutoRouterLearnedV3(plan.operand,[],true),scope:plan.scope}:undefined,
     ...overrides});
 }
 for(const [tag,prior,follow] of [["RU",schedule,"Продолжи в том же духе."],["EN",english,"Keep going from where you left off."]]) {
   it(tag+" standalone effort follows the task, not the previous model",()=>{
     const r=route(follow!,[{text:prior!}]);
     assert.equal(r.tier,"complex"); assert.equal(r.effort,"high"); assert.ok(r.requiresApproval);
     assert.equal(r.suggestUltra,false);
     assert.equal(route(follow!,[{text:easy}]).tier,"simple");
   });
 }
 it("distinguishes changing the subject, literal extraction and a new engineering task",()=>{
   const hist=[{text:schedule}];
   assert.equal(route("Переведи последнее предложение на английский.",hist).tier,"simple");
   assert.equal(route("Новая тема: сколько минут в трёх часах?",hist).tier,"simple");
   assert.equal(route("Give just the first word of your last answer.",hist).tier,"simple");
   for(const p of [review,"Новая задача: разработай алгоритм ежемесячного графика дежурств, учитывая отпуска, сменяемость и минимальный отдых.",
    "New task: design a monthly shift scheduler with minimum rest, vacations and a proof that nobody is double-booked."]) {
      const r=route(p,[{text:easy}]);assert.equal(r.tier,"complex");assert.equal(r.effort,"high");assert.ok(r.requiresApproval);
   }
 });
 it("history revisions and a message arriving before dispatch invalidate its receipt",()=>{
   const first=[{text:schedule}], other=[{text:easy}];
   const p="Продолжай", plan=contextPlan(p,first,2)!;
   const receipt={text:p,estimate:inferAutoRouterLearnedV3(plan.operand,[],true),scope:plan.scope};
   assert.equal(route(p,other,{betaReceipt:receipt}).tier,route(p,other,{betaReceipt:undefined}).tier);
   assert.deepEqual(route(p,first,{messageCount:3,betaReceipt:receipt}),route(p,first,{messageCount:3,betaReceipt:undefined}));
   assert.notEqual(route(review,other,{config:{}}).reason,"V3: current work requirements");
 });
 it("does not override explicit keywords, attachments, model exclusions or custom slots",()=>{
   const h=[{text:easy}];
   assert.equal(route(review,h,{config:{...config,simpleKeywords:["восстановление"]}}).tier,"simple");
   const restricted=route(review,h,{lockedProvider:"codex",config:{...config,excludedKeywords:["astra"]}});
   if(!restricted.providerUnavailable){assert.equal(restricted.selection.instanceId,"codex");assert.ok(!/astra/i.test(restricted.selection.model));}
   assert.deepEqual(route(review,h,{attachmentCount:1}),route(review,h,{attachmentCount:1,betaReceipt:undefined}));
   assert.deepEqual(route(review,h,{enabled:false}),route(review,h,{enabled:false,betaReceipt:undefined}));
 });
 it("does not borrow a quoted, ambiguous, absent or explicitly transformed operand",()=>{
   for (const prior of ["","Which one?","Скопируй фразу «Разработай алгоритм с проверкой конфликтов и восстановления».","Copy the sentence: “Design an algorithm with conflicts and recovery tests.”","Короткое сообщение"]) {
     assert.equal(contextPlan("Продолжай",[{text:prior}],2),null);
   }
   assert.equal(contextPlan('Translate "test conflicts and recovery" to Spanish.',[{text:schedule}],2),null);
   assert.equal(contextPlan("Review the sentence «check conflicts and recovery»",[{text:schedule}],2),null);
   assert.equal(contextPlan("Продолжай",[{text:schedule,boostSource:"old"}],2), null);
 });
 it("bounded copy may lower after negation, but not with unrequested extra side effects",()=>{
   const hist=[{text:schedule}];
   for(const p of ['Не проектируй архитектуру; просто скопируй фразу «конфликт».',
     'Do not design the architecture. Just copy the phrase “recovery plan”.']){
     assert.equal(contextPlan(p,hist,2)?.scope.kind,"literal");
     assert.equal(route(p,hist).tier,"simple");
   }
   for(const p of ['Проектируй архитектуру и скопируй фразу «конфликт».',
     'Do not design the architecture. Copy “example” and implement the recovery strategy.',
     'Copy “first” and “second”, then verify every edge case.'])
     assert.notEqual(contextPlan(p,hist,2)?.scope.kind,"literal");
 });
 it("named return uses a unique previous task, not the most recent subject",()=>{
   const h=[{text:"Design the Orion scheduler with minimum rest, vacations and a proof that nobody is double-booked."},{text:easy}];
   assert.equal(contextPlan("Back to Orion.",h,4)?.scope.kind,"return");
   assert.equal(route("Back to Orion.",h).tier,"complex");
   assert.equal(contextPlan("Back to Orion: translate the heading.",h,4),null);
   assert.equal(contextPlan("Back to Orion.",[...h,{text:"Compare the Orion designs under both operating constraints."}],6),null);
 });
 it("generic scoped continuations select the previous task, with no inherited model metadata",()=>{
   for (const [p,prior] of [["Proceed to the next step.",english],["Давай продолжим с того места, где мы остановились.",schedule]]) {
     assert.equal(contextPlan(p!,[{text:prior!}],2)?.scope.kind,"continuation");
     assert.equal(route(p!,[{text:prior!}]).tier,"complex");
     assert.equal(route(p!,[{text:easy}]).tier,"simple");
   }
 });

});
