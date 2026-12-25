import assert from "node:assert/strict";
import { it } from "node:test";
import { inferAutoRouterLearnedV3 as predict } from "./autoRouterLearnedV3.ts";

// Independent oracle: frozen lab model-03; no lab files or provider calls needed here.
const fixtures = [
  {
    "name": "empty",
    "text": "",
    "context": [],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.42972356354714875,
        0.32145406928388676,
        0.24882236716896464
      ],
      "margin": 0.10826949426326199,
      "decision": "learned",
      "copies": 1,
      "contextUsed": false,
      "workload": {
        "inputChars": 0
      }
    }
  },
  {
    "name": "single operation",
    "text": "Смена начинается в 9:00 и длится 8 часов. Когда она закончится?",
    "context": [],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.7231779419142393,
        0.1698712941435672,
        0.10695076394219342
      ],
      "margin": 0.5533066477706722,
      "decision": "single-clock-operation",
      "copies": 1,
      "contextUsed": false,
      "workload": {
        "inputChars": 63
      }
    }
  },
  {
    "name": "concatenated repeated instruction",
    "text": "Смена начинается в 9:00 и длится 8 часов. Когда она закончится?Смена начинается в 9:00 и длится 8 часов. Когда она закончится?Смена начинается в 9:00 и длится 8 часов. Когда она закончится?Смена начинается в 9:00 и длится 8 часов. Когда она закончится?",
    "context": [],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.7231779419142393,
        0.1698712941435672,
        0.10695076394219342
      ],
      "margin": 0.5533066477706722,
      "decision": "single-clock-operation",
      "copies": 4,
      "contextUsed": false,
      "workload": {
        "inputChars": 252
      }
    }
  },
  {
    "name": "split repeated instruction",
    "text": "Смена начинается в 9:00 и длится 8 часов. Когда она закончится?\nСмена начинается в 9:00 и длится 8 часов. Когда она закончится?",
    "context": [],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.7231779419142393,
        0.1698712941435672,
        0.10695076394219342
      ],
      "margin": 0.5533066477706722,
      "decision": "single-clock-operation",
      "copies": 2,
      "contextUsed": false,
      "workload": {
        "inputChars": 127
      }
    }
  },
  {
    "name": "quiet vs payload",
    "text": "Print the phrase \"A A A\" exactly.",
    "context": [],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.8128680908252907,
        0.1118806569540238,
        0.07525125222068553
      ],
      "margin": 0.7009874338712668,
      "decision": "learned",
      "copies": 1,
      "contextUsed": false,
      "workload": {
        "inputChars": 33
      }
    }
  },
  {
    "name": "scope negation",
    "text": "Do not design the service. Translate the greeting.",
    "context": [],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.4681927825537463,
        0.3059288703491496,
        0.22587834709710405
      ],
      "margin": 0.16226391220459668,
      "decision": "learned",
      "copies": 1,
      "contextUsed": false,
      "workload": {
        "inputChars": 50
      }
    }
  },
  {
    "name": "history",
    "text": "What about the second option?",
    "context": [
      "Design a service and prove its invariants."
    ],
    "expected": {
      "label": "complex",
      "raw": "complex",
      "p": [
        0.2400153468865046,
        0.18454339035366413,
        0.5754412627598312
      ],
      "margin": 0.3354259158733266,
      "decision": "learned",
      "copies": 1,
      "contextUsed": true,
      "workload": {
        "inputChars": 29
      }
    }
  },
  {
    "name": "independent of history",
    "text": "Add 3 + 9.",
    "context": [
      "Design a distributed service."
    ],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.4847548186586914,
        0.3137223281324472,
        0.2015228532088613
      ],
      "margin": 0.1710324905262442,
      "decision": "learned",
      "copies": 1,
      "contextUsed": false,
      "workload": {
        "inputChars": 10
      }
    }
  },
  {
    "name": "English clock",
    "text": "The train starts at 5:45 and runs 3 hours. When does it end?",
    "context": [],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.6533064557857193,
        0.21952611049839738,
        0.1271674337158832
      ],
      "margin": 0.43378034528732196,
      "decision": "single-clock-operation",
      "copies": 1,
      "contextUsed": false,
      "workload": {
        "inputChars": 60
      }
    }
  },
  {
    "name": "clock with constraint",
    "text": "The train starts at 5:45 and runs 3 hours. When does it end if it crosses a time zone?",
    "context": [],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.5509092855546501,
        0.2771242523564811,
        0.17196646208886876
      ],
      "margin": 0.27378503319816905,
      "decision": "learned",
      "copies": 1,
      "contextUsed": false,
      "workload": {
        "inputChars": 86
      }
    }
  },
  {
    "name": "fullwidth Unicode",
    "text": "Convert ２０ grams to milligrams.",
    "context": [],
    "expected": {
      "label": "simple",
      "raw": "simple",
      "p": [
        0.5764097087131198,
        0.2715738137296767,
        0.15201647755720354
      ],
      "margin": 0.3048358949834431,
      "decision": "learned",
      "copies": 1,
      "contextUsed": false,
      "workload": {
        "inputChars": 31
      }
    }
  }
];

for (const {name,text,context,expected} of fixtures) it(name,()=>{
 const actual=predict(text,context);
 const {tier,rawTier,accepted,...oracleFields}=actual;
 assert.deepEqual(oracleFields,expected);
 assert.equal(tier,expected.label);
 assert.equal(rawTier,expected.raw);
 assert.equal(accepted,Boolean(text.trim()));
});
it('does not silently deduplicate data inside a quoted operand',()=>{
 const r=predict('Print the string "hello!hello!hello!" without changing it.');
 assert.equal(r.copies,1);
});
it('separates input workload from the reasoning decision on full repeats',()=>{
 const raw='The train starts at 5:45 and runs 3 hours. When does it end?';
 const a=predict(raw),b=predict(raw.repeat(8));
 assert.equal(b.copies,8);assert.equal(b.tier,a.tier);assert.deepEqual(b.p,a.p);
 assert.equal(b.workload.inputChars,raw.length*8);
});
