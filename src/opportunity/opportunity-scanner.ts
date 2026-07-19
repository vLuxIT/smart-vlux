import { randomUUID } from "node:crypto";
import type { PairCreatedEvent } from "../listeners/pair-created-listener.js";
import { identifyPairAssets } from "./base-assets.js";
import { readTokenMetadata } from "../risk/token-checker.js";
import { waitForLiquidity } from "../risk/liquidity-checker.js";
import { calculateEstimatedFdvUsd } from "../risk/fdv-calculator.js";
import { scoreOpportunity } from "../risk/opportunity-scorer.js";
import { recommendOpportunity } from "../risk/recommendation-engine.js";
import {
  formatLiquidityLockReport,
  verifyLiquidityLock,
} from "../risk/liquidity-lock/liquidity-lock-checker.js";
import type { OpportunityReport } from "../types.js";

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

    // Poll every 3 seconds for up to about 10 minutes.
    attempts: 200,
    delayMs: 3_000,
  });

  if (!liquidity) {
    console.log(
      `Liquidity was not detected within the waiting period for ${token.symbol}.`
    );

    return null;
  }

  console.log("");
  console.log(
    `Liquidity detected for ${token.symbol}: $${liquidity.liquidityUsd.toFixed(2)}`
  );

  const liquidityLock =
    await verifyLiquidityLock(
      event.pairAddress
    );

  console.log("");
  console.log(
    formatLiquidityLockReport(
      liquidityLock
    )
  );
  console.log("");

  if (!liquidityLock.verified) {
    console.log(
      `${token.symbol} skipped: ${liquidityLock.reason}`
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

  const score = scoreOpportunity({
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
    liquidityLock,
    score,
    recommendation,
  };
}
