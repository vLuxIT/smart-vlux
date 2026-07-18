import {
  randomUUID,
} from "node:crypto";

import type {
  OpportunityReport,
  PaperPosition,
} from "../types.js";

import type {
  StrategyConfig,
} from "../strategies/types.js";

export interface OpenPaperPositionParams {
  opportunity: OpportunityReport;
  strategy: StrategyConfig;

  riskScore?: number;
  liquidityLocked?: boolean | null;
}

export function openPaperPosition(
  params: OpenPaperPositionParams
): PaperPosition | null {
  const {
    opportunity,
    strategy,
    riskScore = 0,
    liquidityLocked = null,
  } = params;

  const entryPriceUsd =
    opportunity.valuation.tokenPriceUsd;

  const entryLiquidityUsd =
    opportunity.valuation.liquidityUsd;

  if (
    entryPriceUsd === null ||
    !Number.isFinite(entryPriceUsd) ||
    entryPriceUsd <= 0
  ) {
    return null;
  }

  if (
    entryLiquidityUsd === null ||
    entryLiquidityUsd <
      strategy.minLiquidityUsd
  ) {
    return null;
  }

  if (
    riskScore >
    strategy.maxRiskScore
  ) {
    return null;
  }

  const positionSizeMultiplier =
    liquidityLocked === false
      ? strategy.unlockedLiquiditySizeMultiplier
      : 1;

  const investedUsd =
    strategy.baseInvestmentUsd *
    positionSizeMultiplier;

  const tokenAmount =
    investedUsd /
    entryPriceUsd;

  const initialStopPriceUsd =
    entryPriceUsd *
    (
      1 -
      strategy.initialStopLossPercent /
        100
    );

  return {
    chain:
      opportunity.chain,

    id:
      randomUUID(),

    opportunityId:
      opportunity.id,

    strategyName:
      strategy.name,

    tokenAddress:
      opportunity.candidateToken,

    tokenName:
      opportunity.token.name,

    tokenSymbol:
      opportunity.token.symbol,

    pairAddress:
      opportunity.pairAddress,

    baseTokenAddress:
      opportunity.baseToken,

    baseSymbol:
      opportunity.baseSymbol,

    entryBlock:
      opportunity.analyzedBlock,

    entryTimestamp:
      Date.now(),

    entryPriceUsd,

    entryEstimatedFdvUsd:
      opportunity.valuation.estimatedFdvUsd,

    entryLiquidityUsd,

    investedUsd,

    tokenAmount,

    remainingTokenAmount:
      tokenAmount,

    recoveredCapitalUsd:
      0,

    capitalRecovered:
      false,

    /*
     * These two flags guarantee that capital recovery can
     * execute only once for this position.
     */
    capitalRecoveryExecuted:
      false,

    capitalRecoveryInProgress:
      false,

    initialStopPriceUsd,

    stopPriceUsd:
      initialStopPriceUsd,

    breakEvenTriggerPriceUsd:
      entryPriceUsd *
      strategy.capitalRecoveryTriggerMultiple,

    breakEvenActivated:
      false,

    takeProfitPriceUsd:
      entryPriceUsd *
      strategy.takeProfitMultiple,

    currentPriceUsd:
      entryPriceUsd,

    currentEstimatedFdvUsd:
      opportunity.valuation.estimatedFdvUsd,

    currentLiquidityUsd:
      opportunity.valuation.liquidityUsd,

    highestPriceUsd:
      entryPriceUsd,

    peakEstimatedFdvUsd:
      opportunity.valuation.estimatedFdvUsd,

    lowestPriceUsd:
      entryPriceUsd,

    currentMultiple:
      1,

    pnlUsd:
      0,

    pnlPercent:
      0,

    status:
      "open",
  };
}
