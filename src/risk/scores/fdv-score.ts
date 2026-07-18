import type { ScoreComponent } from "./types.js";

export function scoreFdv(
  estimatedFdvUsd: number | null
): ScoreComponent {
  if (
    estimatedFdvUsd === null ||
    !Number.isFinite(estimatedFdvUsd) ||
    estimatedFdvUsd <= 0
  ) {
    return {
      name: "FDV",
      score: 0,
      maxScore: 15,
      status: "failed",
      reason:
        "Estimated FDV could not be calculated.",
    };
  }

  if (estimatedFdvUsd < 10_000) {
    return {
      name: "FDV",
      score: 10,
      maxScore: 15,
      status: "warning",
      reason: `Estimated FDV is very low at $${estimatedFdvUsd.toFixed(
        2
      )}.`,
    };
  }

  if (estimatedFdvUsd < 25_000) {
    return {
      name: "FDV",
      score: 15,
      maxScore: 15,
      status: "passed",
      reason: `Estimated FDV is approximately $${estimatedFdvUsd.toFixed(
        2
      )}.`,
    };
  }

  if (estimatedFdvUsd < 75_000) {
    return {
      name: "FDV",
      score: 13,
      maxScore: 15,
      status: "passed",
      reason: `Estimated FDV is approximately $${estimatedFdvUsd.toFixed(
        2
      )}.`,
    };
  }

  if (estimatedFdvUsd < 150_000) {
    return {
      name: "FDV",
      score: 10,
      maxScore: 15,
      status: "passed",
      reason: `Estimated FDV is approximately $${estimatedFdvUsd.toFixed(
        2
      )}.`,
    };
  }

  if (estimatedFdvUsd < 500_000) {
    return {
      name: "FDV",
      score: 6,
      maxScore: 15,
      status: "warning",
      reason: `Estimated FDV is moderately high at $${estimatedFdvUsd.toFixed(
        2
      )}.`,
    };
  }

  return {
    name: "FDV",
    score: 2,
    maxScore: 15,
    status: "warning",
    reason: `Estimated FDV is high at $${estimatedFdvUsd.toFixed(
      2
    )}.`,
  };
}