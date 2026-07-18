import { randomUUID } from "node:crypto";

import type { PairCreatedEvent } from "../listeners/pair-created-listener.js";

import {
  identifyPairAssets,
} from "./base-assets.js";

import { readTokenMetadata } from "../risk/token-checker.js";
import { waitForLiquidity } from "../risk/liquidity-checker.js";
import { calculateEstimatedFdvUsd } from "../risk/fdv-calculator.js";
import { scoreOpportunity } from "../risk/opportunity-scorer.js";
import { recommendOpportunity } from "../risk/recommendation-engine.js";

import type {
  OpportunityReport,
} from "../types.js";


export async function analyzePairOpportunity(
  event: PairCreatedEvent
): Promise<OpportunityReport | null> {
  const assets = identifyPairAssets(
    event.token0,
    event.token1
  );

  if (!assets) {
    return null;
  }

  const token = await readTokenMetadata(
    assets.candidateToken
  );

  console.log("");
  console.log(
    `Waiting for liquidity: ${token.symbol}`
  );

  const liquidity = await waitForLiquidity({
    pairAddress: event.pairAddress,

    candidateToken:
      assets.candidateToken,

    candidateDecimals:
      token.decimals,

    baseToken:
      assets.baseToken,

    baseSymbol:
      assets.baseSymbol,

    attempts: 10,
    delayMs: 3_000,
  });

  if (!liquidity) {
    console.log(
      `No usable liquidity found for ${token.symbol}.`
    );

    return null;
  }

  const estimatedFdvUsd =
    calculateEstimatedFdvUsd({
      tokenPriceUsd:
        liquidity.tokenPriceUsd,

      totalSupply:
        token.totalSupply,
    });

    console.log(
  `Checking sellability and taxes: ${token.symbol}`
);



const score =
  scoreOpportunity({
    token,

    liquidityUsd:
      liquidity.liquidityUsd,

    estimatedFdvUsd,

    candidateReserve:
      liquidity.candidateReserve,

    baseReserve:
      liquidity.baseReserve,

    creationBlock:
      event.blockNumber,

    analyzedBlock:
      liquidity.blockNumber,
  });

  const recommendation =
    recommendOpportunity(score);

  return {
    chain: "bsc",

    id: randomUUID(),
    detectedAt: Date.now(),

    pairAddress:
      event.pairAddress,

    candidateToken:
      assets.candidateToken,

    baseToken:
      assets.baseToken,

    baseSymbol:
      assets.baseSymbol,

    creationBlock:
      event.blockNumber,

    analyzedBlock:
      liquidity.blockNumber,

    transactionHash:
      event.transactionHash,

    token,

    valuation: {
      tokenPriceUsd:
        liquidity.tokenPriceUsd,

      totalSupply:
        token.totalSupply,

      estimatedFdvUsd,

      baseReserve:
        liquidity.baseReserve,

      tokenReserve:
        liquidity.candidateReserve,

      liquidityUsd:
        liquidity.liquidityUsd,

      blockNumber:
        liquidity.blockNumber,

      timestamp:
        liquidity.timestamp,
    },

    score,
    recommendation,

  };
}