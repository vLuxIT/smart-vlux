import {
  openPaperPosition,
} from "./paper-executor.js";

import {
  checkBreakEvenSizedSell,
  printBreakEvenSellStressResult,
} from "../risk/break-even-sell-stress-check.js";

import type {
  TradeExecutor,
} from "./types.js";

function validateSlippageAttempts(
  attempts: readonly number[]
): readonly number[] {
  const valid =
    attempts.filter(
      (value) =>
        Number.isFinite(value) &&
        value >= 0 &&
        value < 100
    );

  if (valid.length === 0) {
    throw new Error(
      "At least one valid buy slippage attempt is required."
    );
  }

  return valid;
}

export const shadowExecutor:
  TradeExecutor = {
  mode:
    "shadow",

  async openPosition({
    opportunity,
    strategy,
  }) {
    const slippageAttempts =
      validateSlippageAttempts(
        strategy.buySlippageAttempts
      );

    /*
     * getAmountsOut itself does not execute a transaction and
     * therefore cannot fail because the selected slippage is too
     * low. Shadow mode uses the first slippage value to construct
     * the intended minimum output and records the remaining values
     * as live-execution fallbacks.
     */
    const primarySlippage =
      slippageAttempts[0];

    const fallbackSlippages =
      slippageAttempts.slice(1);

    const stressCheck =
      await checkBreakEvenSizedSell({
        opportunity,
        strategy,

        buySlippagePercent:
          primarySlippage,
      });

    printBreakEvenSellStressResult(
      opportunity,
      stressCheck.result
    );

    if (!stressCheck.result.passed) {
      console.log(
        "Shadow entry rejected by break-even sell stress check."
      );

      return null;
    }

    const quote =
      stressCheck.buyQuote;

    console.log("");
    console.log(
      "================================================="
    );
    console.log(
      "SHADOW PANCAKESWAP BUY PLAN"
    );
    console.log(
      "================================================="
    );
    console.log(
      `Router       : ${quote.routerAddress}`
    );
    console.log(
      `Path         : ${quote.path.join(" -> ")}`
    );
    console.log(
      `Investment   : $${quote.investmentUsd.toFixed(2)}`
    );
    console.log(
      `Base input   : ${quote.amountInBase}`
    );
    console.log(
      `Expected out : ${quote.expectedTokenAmount}`
    );
    console.log(
      `Minimum out  : ${quote.minimumTokenAmount}`
    );
    console.log(
      `Primary slip : ${primarySlippage.toFixed(2)}%`
    );
    console.log(
      `Fallback     : ${
        fallbackSlippages.length === 0
          ? "NONE"
          : fallbackSlippages
              .map(
                (value) =>
                  `${value.toFixed(2)}%`
              )
              .join(" -> ")
      }`
    );
    console.log(
      `Price impact : ${quote.estimatedPriceImpactPercent.toFixed(2)}%`
    );
    console.log(
      `Quote block  : ${quote.quotedBlock.toString()}`
    );
    console.log(
      "Broadcast    : NO"
    );
    console.log(
      "================================================="
    );

    return openPaperPosition({
      opportunity,
      strategy,
      riskScore: 0,
      liquidityLocked: null,
    });
  },
};
