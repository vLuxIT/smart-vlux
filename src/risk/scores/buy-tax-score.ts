import type {
  ScoreComponent,
} from "./types.js";

export function scoreBuyTax(
  buyTaxPercent: number | null
): ScoreComponent {
  if (
    buyTaxPercent === null ||
    !Number.isFinite(buyTaxPercent)
  ) {
    return {
      name: "Buy tax",
      score: 0,
      maxScore: 10,
      status: "failed",
      reason:
        "Buy tax could not be determined.",
    };
  }

  if (buyTaxPercent <= 3) {
    return {
      name: "Buy tax",
      score: 10,
      maxScore: 10,
      status: "passed",
      reason:
        `Buy tax is ${buyTaxPercent.toFixed(2)}%.`,
    };
  }

  if (buyTaxPercent <= 5) {
    return {
      name: "Buy tax",
      score: 9,
      maxScore: 10,
      status: "passed",
      reason:
        `Buy tax is ${buyTaxPercent.toFixed(2)}%.`,
    };
  }

  if (buyTaxPercent <= 8) {
    return {
      name: "Buy tax",
      score: 7,
      maxScore: 10,
      status: "passed",
      reason:
        `Buy tax is ${buyTaxPercent.toFixed(2)}%.`,
    };
  }

  if (buyTaxPercent <= 10) {
    return {
      name: "Buy tax",
      score: 5,
      maxScore: 10,
      status: "warning",
      reason:
        `Buy tax is near the limit at ${buyTaxPercent.toFixed(2)}%.`,
    };
  }

  return {
    name: "Buy tax",
    score: 0,
    maxScore: 10,
    status: "failed",
    reason:
      `Buy tax exceeds the 10% limit at ${buyTaxPercent.toFixed(2)}%.`,
  };
}