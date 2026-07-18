import {
  getShadowAccount,
} from "../../config/shadow-account.js";

import {
  quoteShadowSell,
} from "../../pancakeswap/sell-quote-service.js";

import {
  buildSellTransactionPlan,
  simulateTransactionPlan,
} from "../live/index.js";

import {
  prepareShadowApproval,
} from "./shadow-approval-manager.js";

import type {
  PaperPosition,
} from "../../types.js";

import type {
  StrategyConfig,
} from "../../strategies/types.js";

import type {
  ShadowSellExecutionResult,
  ShadowSellPurpose,
} from "./types.js";

function validSlippageAttempts(
  values: readonly number[]
): readonly number[] {
  const valid =
    values.filter(
      (value) =>
        Number.isFinite(value) &&
        value >= 0 &&
        value < 100
    );

  if (valid.length === 0) {
    throw new Error(
      "At least one valid sell slippage attempt is required."
    );
  }

  return valid;
}

function printResult(
  position: PaperPosition,
  result: ShadowSellExecutionResult
): void {
  console.log("");
  console.log(
    "================================================="
  );
  console.log(
    "SHADOW PANCAKESWAP SELL PLAN"
  );
  console.log(
    "================================================="
  );
  console.log(
    `Token        : ${position.tokenSymbol}`
  );
  console.log(
    `Purpose      : ${result.purpose}`
  );
  console.log(
    `Token amount : ${result.tokenAmount}`
  );
  console.log(
    `Approval     : ${
      result.approval.required
        ? "REQUIRED"
        : "ALREADY SUFFICIENT"
    }`
  );

  if (
    result.approval.simulation
  ) {
    console.log(
      `Approve sim  : ${
        result.approval.simulation.attempted
          ? result.approval.simulation.success
            ? "PASSED"
            : "FAILED"
          : "SKIPPED"
      }`
    );
  }

  for (
    const attempt of
    result.attempts
  ) {
    console.log("");
    console.log(
      `Slippage     : ${attempt.slippagePercent.toFixed(
        2
      )}%`
    );
    console.log(
      `Expected out : ${attempt.expectedBaseAmount}`
    );
    console.log(
      `Minimum out  : ${attempt.minimumBaseAmount}`
    );
    console.log(
      `Simulation   : ${
        attempt.simulation.attempted
          ? attempt.simulation.success
            ? "PASSED"
            : "FAILED"
          : "SKIPPED"
      }`
    );
    console.log(
      `Estimated gas: ${
        attempt.simulation.estimatedGas
          ?.toString() ??
        "UNAVAILABLE"
      }`
    );

    if (
      attempt.simulation.error
    ) {
      console.log(
        `Error        : ${attempt.simulation.error}`
      );
    }

    if (
      attempt.simulation.skippedReason
    ) {
      console.log(
        `Reason       : ${attempt.simulation.skippedReason}`
      );
    }
  }

  console.log("");
  console.log(
    `Selected     : ${
      result.selectedAttempt
        ? `${result.selectedAttempt.slippagePercent.toFixed(
            2
          )}%`
        : "PLAN ONLY"
    }`
  );
  console.log(
    "Broadcast    : NO"
  );
  console.log(
    "================================================="
  );
}

export async function executeShadowSellPlan(params: {
  position: PaperPosition;
  strategy: StrategyConfig;

  tokenAmount: number;
  purpose: ShadowSellPurpose;
}): Promise<ShadowSellExecutionResult> {
  const attempts =
    validSlippageAttempts(
      params.strategy.sellSlippageAttempts
    );

  const shadowAccount =
    getShadowAccount();

  const firstQuote =
    await quoteShadowSell({
      tokenAddress:
        params.position.tokenAddress,

      baseTokenAddress:
        params.position.baseTokenAddress,

      baseSymbol:
        params.position.baseSymbol,

      tokenAmount:
        params.tokenAmount,

      slippagePercent:
        attempts[0],
    });

  const approval =
    await prepareShadowApproval({
      tokenAddress:
        params.position.tokenAddress,

      requiredAmountRaw:
        firstQuote.tokenAmountRaw,
    });

  const sellAttempts:
    ShadowSellExecutionResult["attempts"] =
    [];

  let selectedAttempt:
    ShadowSellExecutionResult["selectedAttempt"] =
    null;

  for (
    const slippagePercent of
    attempts
  ) {
    const quote =
      slippagePercent ===
      firstQuote.slippagePercent
        ? firstQuote
        : await quoteShadowSell({
            tokenAddress:
              params.position.tokenAddress,

            baseTokenAddress:
              params.position.baseTokenAddress,

            baseSymbol:
              params.position.baseSymbol,

            tokenAmount:
              params.tokenAmount,

            slippagePercent,
          });

   const plan =
  buildSellTransactionPlan({
    tokenAddress:
      params.position.tokenAddress,

    baseTokenAddress:
      params.position.baseTokenAddress,

    baseSymbol:
      params.position.baseSymbol,

    /*
     * TOKEN/WBNB:
     * [TOKEN, WBNB]
     *
     * TOKEN/USDT:
     * [TOKEN, USDT, WBNB]
     */
    path:
      quote.path,

    amountInRaw:
      quote.tokenAmountRaw,

    minimumAmountOutRaw:
      quote.minimumBaseAmountRaw,

    slippagePercent,

    recipient:
      shadowAccount,
  });

    const simulation =
      await simulateTransactionPlan(
        plan
      );

    const attempt = {
      slippagePercent,

      expectedBaseAmount:
        quote.expectedBaseAmount,

      expectedBaseAmountRaw:
        quote.expectedBaseAmountRaw,

      minimumBaseAmount:
        quote.minimumBaseAmount,

      minimumBaseAmountRaw:
        quote.minimumBaseAmountRaw,

      plan,
      simulation,
    };

    sellAttempts.push(
      attempt
    );

    if (
      simulation.success
    ) {
      selectedAttempt =
        attempt;

      break;
    }

    /*
     * In walletless shadow mode the simulation is often skipped
     * or fails because the public address does not own the paper
     * tokens. We still generate both 5% and 10% plans.
     */
  }

  const result:
    ShadowSellExecutionResult = {
    purpose:
      params.purpose,

    tokenAmount:
      params.tokenAmount,

    tokenAmountRaw:
      firstQuote.tokenAmountRaw,

    approval,

    attempts:
      sellAttempts,

    selectedAttempt,

    quotedAt:
      firstQuote.quotedAt,

    quotedBlock:
      firstQuote.quotedBlock,
  };

  printResult(
    params.position,
    result
  );

  return result;
}
