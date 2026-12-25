import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { predictLearnedComplexity } from "./autoRouterLearned.ts";

// Oracle recorded from the frozen lab V2, not labels for training or tuning.
const fixtures = [
  {
    "text": "Repeat \"design a system\" verbatim",
    "context": [],
    "tier": "simple",
    "rawTier": "simple",
    "accepted": true,
    "margin": 0.9191043665182732
  },
  {
    "text": "Перепечатай «спроектируй систему»",
    "context": [],
    "tier": "simple",
    "rawTier": "simple",
    "accepted": true,
    "margin": 0.8845133225911047
  },
  {
    "text": "Do not design the service. Translate the greeting.",
    "context": [],
    "tier": "simple",
    "rawTier": "simple",
    "accepted": true,
    "margin": 0.5839072225792378
  },
  {
    "text": "Архитектуру не проектируй. Переведи приветствие.",
    "context": [],
    "tier": "simple",
    "rawTier": "simple",
    "accepted": true,
    "margin": 0.47874221342183043
  },
  {
    "text": "Copy the red label.",
    "context": [
      "Design a service"
    ],
    "tier": "simple",
    "rawTier": "simple",
    "accepted": true,
    "margin": 0.8387918439116802
  },
  {
    "text": "What about the second option?",
    "context": [
      "Design a service"
    ],
    "tier": "simple",
    "rawTier": "simple",
    "accepted": true,
    "margin": 0.4012987943870131
  },
  {
    "text": "",
    "context": [],
    "tier": "medium",
    "rawTier": "simple",
    "accepted": false,
    "margin": 0.807241974891787
  },
  {
    "text": "copy this",
    "context": [],
    "tier": "simple",
    "rawTier": "simple",
    "accepted": true,
    "margin": 0.9063017770537322
  },
  {
    "text": "Сколько букв в слове архитектура?",
    "context": [],
    "tier": "simple",
    "rawTier": "simple",
    "accepted": true,
    "margin": 0.8034849747217857
  },
  {
    "text": "Докажи, что простых чисел бесконечно много.",
    "context": [],
    "tier": "simple",
    "rawTier": "simple",
    "accepted": true,
    "margin": 0.1319790375517716
  },
  {
    "text": "Есть 12 монет. Одна отличается по весу, неизвестно в какую сторону. Дай дерево из трёх взвешиваний на чашечных весах для всех исходов.",
    "context": [],
    "tier": "medium",
    "rawTier": "medium",
    "accepted": true,
    "margin": 0.08226402830754609
  },
  {
    "text": "Два устройства изменили один файл без интернета. Как сохранить обе версии после их подключения?",
    "context": [],
    "tier": "medium",
    "rawTier": "medium",
    "accepted": true,
    "margin": 0.44105754745001585
  }
] as const;
describe("frozen local V2 classifier", () => {
  for (const fixture of fixtures) {
    it(fixture.text || "empty input abstains", () => {
      const result = predictLearnedComplexity(fixture.text, fixture.context);
      assert.equal(result.tier, fixture.tier);
      assert.equal(result.rawTier, fixture.rawTier);
      assert.equal(result.accepted, fixture.accepted);
      assert.ok(Math.abs(result.margin - fixture.margin) < 1e-12);
    });
  }
  it("bounds Unicode input and prior turns without changing a short follow-up", () => {
    const s = "🧩éЁ汉".repeat(2200);
    const ctx = ["ignored", "Design a service" + s, "Compare servers" + s];
    assert.deepEqual(predictLearnedComplexity(s), predictLearnedComplexity(s.slice(0,4096)));
    const followup = "What about the second option?";
    assert.deepEqual(predictLearnedComplexity(followup, ctx), predictLearnedComplexity(followup, ctx.slice(-2).map(t => t.slice(0,1024))));
    assert.ok(Number.isFinite(predictLearnedComplexity(s).margin));
    assert.equal(predictLearnedComplexity(" ".repeat(12000)).accepted, false);
  });
});