import {
  calculateTrueRecoveryTargetUsd,
} from "../trade/trade-manager.js";

import {
  quoteShadowBuy,
} from "../pancakeswap/quote-service.js";

import {
  quoteShadowSell,
} from "../pancakeswap/sell-quote-service.js";

import type {
  OpportunityReport,
} from "../types.js";

import type {
  StrategyConfig,
} from "../strategies/types.js";

import type {
  ShadowBuyQuote,
} from "../pancakeswap/quote-service.js";

export interface BreakEvenSellStressResult {
  passed: boolean;
  score: number;
  maximumScore: 30;

  plannedRecoveryTokenAmount: number;
  projectedRecoveryPriceUsd: number;
  recoveryTargetNetUsd: number;
  recoveryTargetGrossUsd: number;

  quotedSellOutputBnb: number;
  quotedSellOutputUsd: number;

  executionRatio: number;
  estimatedSellImpactPercent: number;

  minimumExecutionRatio: number;
  maximumSellImpactPercent: number;

  reason: string | null;
}

export interface BreakEvenSellStressCheck {
  buyQuote: ShadowBuyQuote;
  result: BreakEvenSellStressResult;
}

function clamp(
  value: number,
  minimum: number,
  maximum: number
): number {
  return Math.min(
    Math.max(value, minimum),
    maximum
  );
}

function scoreExecutionRatio(
  ratio: number
): number {
  if (ratio >= 0.95) {
    return 20;
  }

  if (ratio >= 0.90) {
    return 16;
  }

  if (ratio >= 0.85) {
    return 12;
  }

  if (ratio >= 0.75) {
    return 6;
  }

  return 0;
}

function scoreSellImpact(
  impactPercent: number
): number {
  if (impactPercent <= 3) {
    return 10;
  }

  if (impactPercent <= 6) {
    return 8;
  }

  if (impactPercent <= 10) {
    return 5;
  }

  if (impactPercent <= 15) {
    return 2;
  }

  return 0;
}

export async function checkBreakEvenSizedSell(params: {
  opportunity: OpportunityReport;
  strategy: StrategyConfig;
  buySlippagePercent: number;
}): Promise<BreakEvenSellStressCheck> {
  const {
    opportunity,
    strategy,
  } = params;

  const buyQuote =
    await quoteShadowBuy({
      opportunity,

      investmentUsd:
        strategy.baseInvestmentUsd,

      slippagePercent:
        params.buySlippagePercent,
    });

  const entryPriceUsd =
    opportunity.valuation.tokenPriceUsd;

  if (
    entryPriceUsd === null ||
    !Number.isFinite(entryPriceUsd) ||
    entryPriceUsd <= 0
  ) {
    throw new Error(
      "Break-even sell check requires a valid entry price."
    );
  }

  const projectedRecoveryPriceUsd =
    entryPriceUsd *
    strategy.capitalRecoveryTriggerMultiple;

  /*
   * This is the net amount we want back after the recovery sell.
   */
  const recoveryTargetNetUsd =
    strategy.baseInvestmentUsd *
    (
      1 +
      strategy.minimumRecoveryBufferPercent /
        100
    );

  /*
   * Gross sell value required before estimated exit costs.
   */
  const recoveryTargetGrossUsd =
    calculateTrueRecoveryTargetUsd({
      investedUsd:
        strategy.baseInvestmentUsd,

      alreadyRecoveredUsd:
        0,

      estimatedExitCostPercent:
        strategy.estimatedExitCostPercent,

      minimumRecoveryBufferPercent:
        strategy.minimumRecoveryBufferPercent,
    });

  const plannedRecoveryTokenAmount =
    Math.min(
      recoveryTargetGrossUsd /
        projectedRecoveryPriceUsd,

      buyQuote.expectedTokenAmount
    );

  if (
    !Number.isFinite(
      plannedRecoveryTokenAmount
    ) ||
    plannedRecoveryTokenAmount <= 0
  ) {
    throw new Error(
      "Calculated break-even recovery token amount is invalid."
    );
  }

  /*
   * Stress the current pool with the exact number of tokens that
   * would be sold when the recovery trigger is reached.
   *
   * This does not predict future reserves. It answers:
   * "Can this pool currently absorb our planned recovery-sized sell
   * without extreme value loss?"
   */
  const sellQuote =
    await quoteShadowSell({
      tokenAddress:
        opportunity.candidateToken,

      baseTokenAddress:
        opportunity.baseToken,

      baseSymbol:
        opportunity.baseSymbol,

      tokenAmount:
        plannedRecoveryTokenAmount,

      slippagePercent:
        strategy.preTradeSellQuoteSlippagePercent,
    });

  const quotedSellOutputBnb =
    sellQuote.expectedBaseAmount;

  const quotedSellOutputUsd =
    quotedSellOutputBnb *
    buyQuote.inputAssetPriceUsd;

  /*
   * At the current entry price, the planned recovery tokens have
   * half the projected 2x value. Comparing quoted output to their
   * current theoretical value isolates route/tax/price-impact loss.
   */
  const theoreticalCurrentValueUsd =
    plannedRecoveryTokenAmount *
    entryPriceUsd;

  const executionRatio =
    theoreticalCurrentValueUsd <= 0
      ? 0
      : quotedSellOutputUsd /
        theoreticalCurrentValueUsd;

  const estimatedSellImpactPercent =
    clamp(
      (
        1 -
        executionRatio
      ) * 100,
      0,
      100
    );

  const score =
    scoreExecutionRatio(
      executionRatio
    ) +
    scoreSellImpact(
      estimatedSellImpactPercent
    );

  const minimumExecutionRatio =
    strategy.minimumRecoverySellExecutionRatio;

  const maximumSellImpactPercent =
    strategy.maxRecoverySellImpactPercent;

  let reason:
    string | null =
    null;

  if (
    executionRatio <
    minimumExecutionRatio
  ) {
    reason =
      `Projected recovery sell returns only ${(executionRatio * 100).toFixed(
        2
      )}% of current theoretical value.`;
  } else if (
    estimatedSellImpactPercent >
    maximumSellImpactPercent
  ) {
    reason =
      `Projected recovery sell impact is ${estimatedSellImpactPercent.toFixed(
        2
      )}%.`;
  }

  return {
    buyQuote,

    result: {
      passed:
        reason === null,

      score,
      maximumScore:
        30,

      plannedRecoveryTokenAmount,
      projectedRecoveryPriceUsd,
      recoveryTargetNetUsd,
      recoveryTargetGrossUsd,

      quotedSellOutputBnb,
      quotedSellOutputUsd,

      executionRatio,
      estimatedSellImpactPercent,

      minimumExecutionRatio,
      maximumSellImpactPercent,

      reason,
    },
  };
}

export function printBreakEvenSellStressResult(
  opportunity: OpportunityReport,
  result: BreakEvenSellStressResult
): void {
  console.log("");
  console.log(
    "BREAK-EVEN SELL STRESS CHECK"
  );
  console.log(
    "-------------------------"
  );
  console.log(
    `Token          : ${opportunity.token.symbol}`
  );
  console.log(
    `Recovery sell  : ${result.plannedRecoveryTokenAmount}`
  );
  console.log(
    `Trigger price  : $${result.projectedRecoveryPriceUsd.toPrecision(
      8
    )}`
  );
  console.log(
    `Quoted output  : ${result.quotedSellOutputBnb} BNB`
  );
  console.log(
    `Output value   : $${result.quotedSellOutputUsd.toFixed(
      4
    )}`
  );
  console.log(
    `Execution ratio: ${(result.executionRatio * 100).toFixed(
      2
    )}%`
  );
  console.log(
    `Sell impact    : ${result.estimatedSellImpactPercent.toFixed(
      2
    )}%`
  );
  console.log(
    `Stress score   : ${result.score}/${result.maximumScore}`
  );
  console.log(
    `Result         : ${
      result.passed
        ? "PASSED"
        : "FAILED"
    }`
  );

  if (result.reason) {
    console.log(
      `Reason         : ${result.reason}`
    );
  }
}
