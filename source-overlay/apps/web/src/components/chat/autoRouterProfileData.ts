// Generated from the dated public research tables in the project (2026-12-25). Do not use missing data as zero.
export const MODEL_RESEARCH_PROFILES = {
  "gpt-6.3-astra": {
    "family": "gpt",
    "quotaPrior": 1.06,
    "general": {
      "low": {
        "quality": 39,
        "apiCost": 0.41,
        "terminal": 48.5,
        "frontier": 23.3
      },
      "medium": {
        "quality": 54,
        "apiCost": 1.2,
        "terminal": 60.6,
        "frontier": 44.8
      },
      "high": {
        "quality": 58,
        "apiCost": 2.39,
        "terminal": 64.1,
        "frontier": 45
      },
      "xhigh": {
        "quality": 59,
        "apiCost": 3.38,
        "terminal": 66.7,
        "frontier": 44.6
      },
      "max": {
        "quality": 61,
        "apiCost": 8.71,
        "terminal": 66.2,
        "frontier": 48.4
      },
      "persistent": {
        "quality": 61,
        "apiCost": 30.53,
        "terminal": 63.6,
        "frontier": 48.1
      }
    },
    "agent": {
      "low": {
        "codingAgentIndex": 34,
        "apiCostPerTaskUsd": 0.52,
        "timeMinutes": 6.1,
        "frontierCode": 26,
        "terminalBench": 44,
        "sweAtlasQnA": 33
      },
      "medium": {
        "codingAgentIndex": 50,
        "apiCostPerTaskUsd": 1.05,
        "timeMinutes": 8.1,
        "frontierCode": 40,
        "terminalBench": 63,
        "sweAtlasQnA": 47
      },
      "high": {
        "codingAgentIndex": 54,
        "apiCostPerTaskUsd": 2.15,
        "timeMinutes": 10.5,
        "frontierCode": 44,
        "terminalBench": 67,
        "sweAtlasQnA": 50
      },
      "xhigh": {
        "codingAgentIndex": 54,
        "apiCostPerTaskUsd": 3.35,
        "timeMinutes": 14.4,
        "frontierCode": 43,
        "terminalBench": 66,
        "sweAtlasQnA": 52
      },
      "max": {
        "codingAgentIndex": 55,
        "apiCostPerTaskUsd": 6.2,
        "timeMinutes": 22.7,
        "frontierCode": 45,
        "terminalBench": 66,
        "sweAtlasQnA": 55
      }
    }
  },
  "gpt-6.2-astra": {
    "family": "gpt",
    "quotaPrior": 3.19,
    "general": {},
    "agent": {
      "low": {
        "codingAgentIndex": 36,
        "apiCostPerTaskUsd": 0.7,
        "timeMinutes": 7.8,
        "frontierCode": 27,
        "terminalBench": 44,
        "sweAtlasQnA": 36
      },
      "medium": {
        "codingAgentIndex": 49,
        "apiCostPerTaskUsd": 1.2,
        "timeMinutes": 11.6,
        "frontierCode": 40,
        "terminalBench": 54,
        "sweAtlasQnA": 54
      },
      "high": {
        "codingAgentIndex": 52,
        "apiCostPerTaskUsd": 2.37,
        "timeMinutes": 15.8,
        "frontierCode": 42,
        "terminalBench": 60,
        "sweAtlasQnA": 55
      },
      "xhigh": {
        "codingAgentIndex": 53,
        "apiCostPerTaskUsd": 3.2,
        "timeMinutes": 16.5,
        "frontierCode": 43,
        "terminalBench": 62,
        "sweAtlasQnA": 54
      },
      "max": {
        "codingAgentIndex": 53,
        "apiCostPerTaskUsd": 5.12,
        "timeMinutes": 25.1,
        "frontierCode": 42,
        "terminalBench": 64,
        "sweAtlasQnA": 55
      }
    }
  },
  "gpt-6.2-sol": {
    "family": "gpt",
    "quotaPrior": 1,
    "general": {
      "low": {
        "quality": 36,
        "apiCost": 0.22,
        "terminal": 37.9,
        "frontier": 31.4
      },
      "medium": {
        "quality": 48,
        "apiCost": 0.47,
        "terminal": 53.5,
        "frontier": 41.4
      },
      "high": {
        "quality": 51,
        "apiCost": 0.65,
        "terminal": 58.1,
        "frontier": 40.2
      },
      "xhigh": {
        "quality": 52,
        "apiCost": 0.73,
        "terminal": 55.1,
        "frontier": 42.8
      },
      "max": {
        "quality": 54,
        "apiCost": 1.14,
        "terminal": 60.1,
        "frontier": 44.4
      }
    },
    "agent": {
      "low": {
        "codingAgentIndex": 37,
        "apiCostPerTaskUsd": 0.33,
        "timeMinutes": 7.2,
        "frontierCode": 28,
        "terminalBench": 41,
        "sweAtlasQnA": 42
      },
      "medium": {
        "codingAgentIndex": 45,
        "apiCostPerTaskUsd": 0.57,
        "timeMinutes": 8.4,
        "frontierCode": 36,
        "terminalBench": 49,
        "sweAtlasQnA": 50
      },
      "high": {
        "codingAgentIndex": 47,
        "apiCostPerTaskUsd": 0.76,
        "timeMinutes": 10.6,
        "frontierCode": 38,
        "terminalBench": 54,
        "sweAtlasQnA": 51
      },
      "xhigh": {
        "codingAgentIndex": 50,
        "apiCostPerTaskUsd": 0.9,
        "timeMinutes": 12.6,
        "frontierCode": 40,
        "terminalBench": 58,
        "sweAtlasQnA": 51
      },
      "max": {
        "codingAgentIndex": 49,
        "apiCostPerTaskUsd": 1.22,
        "timeMinutes": 17.5,
        "frontierCode": 42,
        "terminalBench": 58,
        "sweAtlasQnA": 46
      }
    }
  },
  "gpt-6-astra": {
    "family": "gpt",
    "quotaPrior": 3.69,
    "general": {},
    "agent": {
      "max": {
        "codingAgentIndex": 53,
        "apiCostPerTaskUsd": 7.63,
        "timeMinutes": 26,
        "frontierCode": 43,
        "terminalBench": 58,
        "sweAtlasQnA": 59
      }
    }
  },
  "gpt-6.1-sol": {
    "family": "gpt",
    "quotaPrior": 1.13,
    "general": {},
    "agent": {
      "max": {
        "codingAgentIndex": 52,
        "apiCostPerTaskUsd": 1.51,
        "timeMinutes": 21.9,
        "frontierCode": 42,
        "terminalBench": 54,
        "sweAtlasQnA": 60
      }
    }
  },
  "gpt-6.1-terra": {
    "family": "gpt",
    "quotaPrior": 0.55,
    "general": {
      "low": {
        "quality": 25,
        "apiCost": 0.0783,
        "terminal": 15.2,
        "frontier": 24.5
      },
      "medium": {
        "quality": 34,
        "apiCost": 0.2,
        "terminal": 31.8,
        "frontier": 34.5
      },
      "high": {
        "quality": 38,
        "apiCost": 0.31,
        "terminal": 42.9,
        "frontier": 37.5
      },
      "xhigh": {
        "quality": 41,
        "apiCost": 0.46,
        "terminal": 46.5,
        "frontier": 36.9
      },
      "max": {
        "quality": 47,
        "apiCost": 1.08,
        "terminal": 56.6,
        "frontier": 42.1
      },
      "non-reasoning": {
        "quality": 28,
        "apiCost": 0.27,
        "terminal": 26.8,
        "frontier": 33.4
      }
    },
    "agent": {
      "max": {
        "codingAgentIndex": 49,
        "apiCostPerTaskUsd": 1.53,
        "timeMinutes": 28.1,
        "frontierCode": 41,
        "terminalBench": 51,
        "sweAtlasQnA": 54
      }
    }
  },
  "gpt-6-sol": {
    "family": "gpt",
    "quotaPrior": 1.17,
    "general": {},
    "agent": {}
  },
  "gpt-6-luna": {
    "family": "gpt",
    "quotaPrior": 0.05,
    "general": {
      "low": {
        "quality": 9,
        "apiCost": 0.0048,
        "terminal": 0,
        "frontier": 2.2
      },
      "medium": {
        "quality": 16,
        "apiCost": 0.0524,
        "terminal": 2.5,
        "frontier": 12.8
      },
      "high": {
        "quality": 19,
        "apiCost": 0.11,
        "terminal": 5.1,
        "frontier": 18.6
      },
      "xhigh": {
        "quality": 21,
        "apiCost": 0.16,
        "terminal": 8.1,
        "frontier": 18.4
      },
      "max": {
        "quality": 24,
        "apiCost": 0.27,
        "terminal": 12.6,
        "frontier": 25.2
      },
      "non-reasoning": {
        "quality": 9,
        "apiCost": 0.16,
        "terminal": 1.5,
        "frontier": 1.6
      }
    },
    "agent": {
      "max": {
        "codingAgentIndex": 26,
        "apiCostPerTaskUsd": 0.19,
        "timeMinutes": 23.5,
        "frontierCode": 24,
        "terminalBench": 15,
        "sweAtlasQnA": 38
      }
    }
  },
  "gpt-5.6-sol": {
    "family": "gpt",
    "quotaPrior": null,
    "general": {},
    "agent": {}
  },
  "gpt-5.6-terra": {
    "family": "gpt",
    "quotaPrior": null,
    "general": {},
    "agent": {}
  },
  "gpt-5.6-luna": {
    "family": "gpt",
    "quotaPrior": null,
    "general": {},
    "agent": {}
  },
  "gemini-helium": {
    "family": "gemini",
    "quotaPrior": null,
    "general": {
      "minimal": {
        "quality": 21,
        "apiCost": 0.15,
        "terminal": 7.1,
        "frontier": 6.1
      },
      "low": {
        "quality": 25,
        "apiCost": 0.21,
        "terminal": 9.6,
        "frontier": 9.6
      },
      "medium": {
        "quality": 40,
        "apiCost": 0.91,
        "terminal": 39.4,
        "frontier": 23.8
      },
      "high": {
        "quality": 50,
        "apiCost": 2.25,
        "terminal": 58.6,
        "frontier": 37.1
      },
      "xhigh": {
        "quality": 55,
        "apiCost": 3.8,
        "terminal": 62.1,
        "frontier": 40.2
      }
    },
    "agent": {
      "low": {
        "codingAgentIndex": 14,
        "apiCostPerTaskUsd": 0.22,
        "timeMinutes": 3.9,
        "frontierCode": 9,
        "terminalBench": 14,
        "sweAtlasQnA": 19
      },
      "medium": {
        "codingAgentIndex": 34,
        "apiCostPerTaskUsd": 0.63,
        "timeMinutes": 8.3,
        "frontierCode": 24,
        "terminalBench": 47,
        "sweAtlasQnA": 31
      },
      "high": {
        "codingAgentIndex": 47,
        "apiCostPerTaskUsd": 1.27,
        "timeMinutes": 13.8,
        "frontierCode": 35,
        "terminalBench": 60,
        "sweAtlasQnA": 46
      },
      "xhigh": {
        "codingAgentIndex": 50,
        "apiCostPerTaskUsd": 1.72,
        "timeMinutes": 15.7,
        "frontierCode": 40,
        "terminalBench": 60,
        "sweAtlasQnA": 51
      }
    }
  },
  "gemini-4-hydrogen": {
    "family": "gemini",
    "quotaPrior": null,
    "general": {
      "low": {
        "quality": 22,
        "apiCost": 0.41,
        "terminal": 6.6,
        "frontier": 9.3
      },
      "medium": {
        "quality": 36,
        "apiCost": 0.95,
        "terminal": 28.8,
        "frontier": 31.5
      },
      "high": {
        "quality": 47,
        "apiCost": 2.19,
        "terminal": 56.1,
        "frontier": 36.3
      },
      "xhigh": {
        "quality": 51,
        "apiCost": 3.74,
        "terminal": 56.1,
        "frontier": 39
      }
    },
    "agent": {
      "high": {
        "codingAgentIndex": 50,
        "apiCostPerTaskUsd": 2.25,
        "timeMinutes": 19,
        "frontierCode": 38,
        "terminalBench": 59,
        "sweAtlasQnA": 55
      },
      "xhigh": {
        "codingAgentIndex": 52,
        "apiCostPerTaskUsd": 4.42,
        "timeMinutes": 32,
        "frontierCode": 37,
        "terminalBench": 60,
        "sweAtlasQnA": 60
      }
    }
  },
  "gemini-4-neon": {
    "family": "gemini",
    "quotaPrior": null,
    "general": {
      "low": {
        "quality": 39,
        "apiCost": 1.02,
        "terminal": 32.8,
        "frontier": 26.9
      },
      "medium": {
        "quality": 51,
        "apiCost": 2.18,
        "terminal": 55.1,
        "frontier": 36.9
      },
      "high": {
        "quality": 57,
        "apiCost": 4.36,
        "terminal": 63.6,
        "frontier": 43.3
      },
      "xhigh": {
        "quality": 59,
        "apiCost": 7.54,
        "terminal": 65.2,
        "frontier": 44.4
      }
    },
    "agent": {
      "high": {
        "codingAgentIndex": 55,
        "apiCostPerTaskUsd": 4.1,
        "timeMinutes": 23.3,
        "frontierCode": 41,
        "terminalBench": 65,
        "sweAtlasQnA": 60
      },
      "xhigh": {
        "codingAgentIndex": 59,
        "apiCostPerTaskUsd": 6.86,
        "timeMinutes": 30.5,
        "frontierCode": 43,
        "terminalBench": 66,
        "sweAtlasQnA": 68
      }
    }
  },
  "gemini-4-carbon": {
    "family": "gemini",
    "quotaPrior": null,
    "general": {
      "low": {
        "quality": 50,
        "apiCost": 8.05,
        "terminal": 62.1,
        "frontier": 29.6
      },
      "medium": {
        "quality": 53,
        "apiCost": 7.45,
        "terminal": 61.6,
        "frontier": 39.5
      },
      "high": {
        "quality": 55,
        "apiCost": 8.75,
        "terminal": 66.7,
        "frontier": 40.6
      }
    },
    "agent": {
      "high": {
        "codingAgentIndex": 55,
        "apiCostPerTaskUsd": 9.75,
        "timeMinutes": 33.6,
        "frontierCode": 38,
        "terminalBench": 65,
        "sweAtlasQnA": 64
      }
    }
  },
  "gemini-4-argon": {
    "family": "gemini",
    "quotaPrior": null,
    "general": {},
    "agent": {
      "high": {
        "codingAgentIndex": 45,
        "apiCostPerTaskUsd": 9.47,
        "timeMinutes": 37.8,
        "frontierCode": 25,
        "terminalBench": 57,
        "sweAtlasQnA": 55
      }
    }
  }
} as const;
