import type {
  TradeSafetyCheck,
} from "../honeypot-checker.js";

import type {
  ScoreComponent,
} from "./types.js";

export function scoreSellability(
  safety: TradeSafetyCheck
): ScoreComponent {
  if (!safety.checked) {
    return {
      name: "Sellability",
      score: 0,
      maxScore: 15,
      status: "failed",
      reason:
        safety.failureReason ??
        "Sellability was not checked.",
    };
  }

  if (
    safety.isHoneypot === true ||
    !safety.canSell
  ) {
    return {
      name: "Sellability",
      score: 0,
      maxScore: 15,
      status: "failed",
      reason:
        safety.failureReason ??
        "The simulation could not sell the token.",
    };
  }

  return {
    name: "Sellability",
    score: 15,
    maxScore: 15,
    status: "passed",
    reason:
      "The buy/sell simulation successfully sold the token.",
  };
}