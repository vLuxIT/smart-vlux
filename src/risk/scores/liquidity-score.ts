import type { ScoreComponent } from "./types.js";

export function scoreLiquidity(
  liquidityUsd: number
): ScoreComponent {
  if (
    !Number.isFinite(liquidityUsd) ||
    liquidityUsd <= 0
  ) {
    return {
      name: "Liquidity",
      score: 0,
      maxScore: 15,
      status: "failed",
      reason: "No usable liquidity was detected.",
    };
  }

  if (liquidityUsd < 3_000) {
    return {
      name: "Liquidity",
      score: 0,
      maxScore: 15,
      status: "failed",
      reason: `Liquidity is only $${liquidityUsd.toFixed(
        2
      )}.`,
    };
  }

  if (liquidityUsd < 5_000) {
    return {
      name: "Liquidity",
      score: 3,
      maxScore: 15,
      status: "warning",
      reason: `Liquidity is approximately $${liquidityUsd.toFixed(
        2
      )}.`,
    };
  }

  if (liquidityUsd < 10_000) {
    return {
      name: "Liquidity",
      score: 8,
      maxScore: 15,
      status: "warning",
      reason: `Liquidity is approximately $${liquidityUsd.toFixed(
        2
      )}.`,
    };
  }

  if (liquidityUsd < 15_000) {
    return {
      name: "Liquidity",
      score: 12,
      maxScore: 15,
      status: "passed",
      reason: `Liquidity is approximately $${liquidityUsd.toFixed(
        2
      )}.`,
    };
  }

  return {
    name: "Liquidity",
    score: 15,
    maxScore: 15,
    status: "passed",
    reason: `Liquidity exceeds the $15,000 target at approximately $${liquidityUsd.toFixed(
      2
    )}.`,
  };
}