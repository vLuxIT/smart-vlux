import {
  formatUnits,
  parseAbi,
} from "viem";

import {
  checkBreakEvenSizedSell,
  printBreakEvenSellStressResult,
} from "../../risk/break-even-sell-stress-check.js";

import {
  readTokenDecimals,
} from "../../risk/token-checker.js";

import {
  buildBuyTransactionPlan,
} from "./build-buy.js";

import {
  liveAccount,
  livePublicClient,
} from "./live-client.js";

import {
  sendLiveTransactionPlan,
} from "./live-transaction-sender.js";

import type {
  OpportunityReport,
} from "../../types.js";

import type {
  StrategyConfig,
} from "../../strategies/types.js";

const ERC20_BALANCE_ABI =
  parseAbi([
    "function balanceOf(address owner) view returns (uint256)",
  ]);

export interface LiveBuyResult {
  transactionHash:
    `0x${string}`;

  slippagePercent:
    number;

  blockNumber:
    bigint;

  gasUsed:
    bigint;

  effectiveGasPrice:
    bigint;

  /*
   * Actual wallet balance increase after the confirmed buy.
   * This includes the effects of buy tax, transfer fees,
   * slippage and real execution.
   */
  actualTokenAmountRaw:
    bigint;

  actualTokenAmount:
    number;

  tokenDecimals:
    number;

  investmentUsd:
    number;

  effectiveEntryPriceUsd:
    number;
}

function describeError(
  error: unknown
): string {
  return error instanceof Error
    ? error.message
    : String(error);
}

function isRetryableSlippageError(
  error: unknown
): boolean {
  const message =
    describeError(
      error
    ).toLowerCase();

  return (
    message.includes(
      "insufficient_output_amount"
    ) ||
    message.includes(
      "too little received"
    ) ||
    message.includes(
      "slippage"
    )
  );
}

async function readWalletTokenBalance(
  tokenAddress:
    OpportunityReport["candidateToken"]
): Promise<bigint> {
  return livePublicClient.readContract({
    address:
      tokenAddress,

    abi:
      ERC20_BALANCE_ABI,

    functionName:
      "balanceOf",

    args: [
      liveAccount.address,
    ],
  });
}

export async function executeLiveBuy(params: {
  opportunity:
    OpportunityReport;

  strategy:
    StrategyConfig;
}): Promise<LiveBuyResult> {
  const attempts =
    params.strategy
      .buySlippageAttempts;

  const tokenDecimals =
    await readTokenDecimals(
      params.opportunity
        .candidateToken
    );

  let lastError:
    unknown = null;

  for (
    let index = 0;
    index < attempts.length;
    index++
  ) {
    const slippagePercent =
      attempts[index];

    try {
      const stressCheck =
        await checkBreakEvenSizedSell({
          opportunity:
            params.opportunity,

          strategy:
            params.strategy,

          buySlippagePercent:
            slippagePercent,
        });

      printBreakEvenSellStressResult(
        params.opportunity,
        stressCheck.result
      );

      if (!stressCheck.result.passed) {
        throw new Error(
          stressCheck.result.reason ??
          "Break-even sell stress check failed."
        );
      }

      const quote =
        stressCheck.buyQuote;

      const plan =
        buildBuyTransactionPlan({
          opportunity:
            params.opportunity,

          quote,

          recipient:
            liveAccount.address,
        });

      /*
       * Read the real token balance immediately before sending.
       * The post-confirmation difference is the only reliable
       * source for the amount actually received.
       */
      const balanceBefore =
        await readWalletTokenBalance(
          params.opportunity
            .candidateToken
        );

      const result =
        await sendLiveTransactionPlan(
          plan
        );

      const balanceAfter =
        await readWalletTokenBalance(
          params.opportunity
            .candidateToken
        );

      const actualTokenAmountRaw =
        balanceAfter >
        balanceBefore
          ? balanceAfter -
            balanceBefore
          : 0n;

      if (
        actualTokenAmountRaw <=
        0n
      ) {
        throw new Error(
          [
            "Buy transaction confirmed, but no token balance increase was detected.",
            `Transaction: ${result.hash}`,
          ].join(" ")
        );
      }

      const actualTokenAmount =
        Number(
          formatUnits(
            actualTokenAmountRaw,
            tokenDecimals
          )
        );

      if (
        !Number.isFinite(
          actualTokenAmount
        ) ||
        actualTokenAmount <= 0
      ) {
        throw new Error(
          "Actual received token amount could not be converted safely."
        );
      }

      const investmentUsd =
        quote.investmentUsd;

      const effectiveEntryPriceUsd =
        investmentUsd /
        actualTokenAmount;

      console.log("");
      console.log(
        "LIVE BUY CONFIRMED"
      );
      console.log(
        "-------------------------"
      );
      console.log(
        `Token          : ${params.opportunity.token.symbol}`
      );
      console.log(
        `Slippage       : ${slippagePercent}%`
      );
      console.log(
        `Tx hash        : ${result.hash}`
      );
      console.log(
        `Block          : ${result.blockNumber.toString()}`
      );
      console.log(
        `Gas used       : ${result.gasUsed.toString()}`
      );
      console.log(
        `Quoted tokens  : ${quote.expectedTokenAmount}`
      );
      console.log(
        `Actual received: ${actualTokenAmount}`
      );
      console.log(
        `Effective entry: $${effectiveEntryPriceUsd.toPrecision(
          8
        )}`
      );

      return {
        transactionHash:
          result.hash,

        slippagePercent,

        blockNumber:
          result.blockNumber,

        gasUsed:
          result.gasUsed,

        effectiveGasPrice:
          result.effectiveGasPrice,

        actualTokenAmountRaw,

        actualTokenAmount,

        tokenDecimals,

        investmentUsd,

        effectiveEntryPriceUsd,
      };
    } catch (error) {
      lastError =
        error;

      const hasFallback =
        index <
        attempts.length -
        1;

      if (
        !hasFallback ||
        !isRetryableSlippageError(
          error
        )
      ) {
        throw error;
      }

      console.warn(
        `Live buy failed at ${slippagePercent}% slippage. Retrying with ${attempts[index + 1]}%.`
      );
    }
  }

  throw (
    lastError ??
    new Error(
      "Live buy failed."
    )
  );
}
