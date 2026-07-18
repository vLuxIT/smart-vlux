import type {
  OpportunityScore,
  TokenMetadata,
} from "../types.js";

import {
  scoreAge,
  scoreFdv,
  scoreLiquidity,
  scoreMetadata,
  scorePoolReadiness,
} from "./scores/index.js";

export function scoreOpportunity(params: {
  token: TokenMetadata;

  liquidityUsd: number;
  estimatedFdvUsd: number | null;

  candidateReserve: number;
  baseReserve: number;

  creationBlock: bigint;
  analyzedBlock: bigint;
}): OpportunityScore {
  const liquidity = scoreLiquidity(
    params.liquidityUsd
  );

  const fdv = scoreFdv(
    params.estimatedFdvUsd
  );

  const age = scoreAge(
    params.analyzedBlock -
      params.creationBlock
  );

  const metadata = scoreMetadata(
    params.token
  );

  const poolReadiness =
    scorePoolReadiness({
      candidateReserve:
        params.candidateReserve,

      baseReserve:
        params.baseReserve,
    });

  const components = [
    liquidity,
    fdv,
    age,
    metadata,
    poolReadiness,
  ];

  const total = components.reduce(
    (sum, component) =>
      sum + component.score,
    0
  );

  const maximum = components.reduce(
    (sum, component) =>
      sum + component.maxScore,
    0
  );

  const percent =
    maximum === 0
      ? 0
      : (total / maximum) * 100;

  const criticalChecksPassed =
    params.liquidityUsd >= 15_000 &&
    poolReadiness.status !== "failed";

  return {
    total,
    maximum,
    percent,

    breakdown: {
      liquidity,
      fdv,
      age,
      metadata,
      poolReadiness,
    },

    reasons: components.map(
      (component) => component.reason
    ),

    criticalChecksPassed,
  };
}