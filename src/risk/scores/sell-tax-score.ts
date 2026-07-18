import type {
  ScoreComponent,
} from "./types.js";

export function scoreSellTax(
  sellTaxPercent: number | null
): ScoreComponent {
  if (
    sellTaxPercent === null ||
    !Number.isFinite(sellTaxPercent)
  ) {
    return {
      name: "Sell tax",
      score: 0,
      maxScore: 10,
      status: "failed",
      reason:
        "Sell tax could not be determined.",
    };
  }

  if (sellTaxPercent <= 3) {
    return {
      name: "Sell tax",
      score: 10,
      maxScore: 10,
      status: "passed",
      reason:
        `Sell tax is ${sellTaxPercent.toFixed(2)}%.`,
    };
  }

  if (sellTaxPercent <= 5) {
    return {
      name: "Sell tax",
      score: 9,
      maxScore: 10,
      status: "passed",
      reason:
        `Sell tax is ${sellTaxPercent.toFixed(2)}%.`,
    };
  }

  if (sellTaxPercent <= 8) {
    return {
      name: "Sell tax",
      score: 7,
      maxScore: 10,
      status: "passed",
      reason:
        `Sell tax is ${sellTaxPercent.toFixed(2)}%.`,
    };
  }

  if (sellTaxPercent <= 10) {
    return {
      name: "Sell tax",
      score: 5,
      maxScore: 10,
      status: "warning",
      reason:
        `Sell tax is near the limit at ${sellTaxPercent.toFixed(2)}%.`,
    };
  }

  return {
    name: "Sell tax",
    score: 0,
    maxScore: 10,
    status: "failed",
    reason:
      `Sell tax exceeds the 10% limit at ${sellTaxPercent.toFixed(2)}%.`,
  };
}