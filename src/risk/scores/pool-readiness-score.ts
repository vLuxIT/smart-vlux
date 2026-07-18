import type { ScoreComponent } from "./types.js";

export function scorePoolReadiness(params: {
  candidateReserve: number;
  baseReserve: number;
}): ScoreComponent {
  const ready =
    Number.isFinite(params.candidateReserve) &&
    Number.isFinite(params.baseReserve) &&
    params.candidateReserve > 0 &&
    params.baseReserve > 0;

  if (!ready) {
    return {
      name: "Pool readiness",
      score: 0,
      maxScore: 5,
      status: "failed",
      reason:
        "The pair does not yet have usable reserves.",
    };
  }

  return {
    name: "Pool readiness",
    score: 5,
    maxScore: 5,
    status: "passed",
    reason:
      "Both sides of the pool contain usable reserves.",
  };
}