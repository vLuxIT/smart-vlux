import {
  maxUint256,
} from "viem";

import {
  getShadowAccount,
} from "../../config/shadow-account.js";

import {
  ERC20_EXECUTION_ABI,
} from "../../pancakeswap/erc20-abi.js";

import {
  PANCAKE_V2_ROUTER,
} from "../../pancakeswap/router-abi.js";

import {
  quoteShadowSell,
} from "../../pancakeswap/sell-quote-service.js";

import {
  buildApprovalTransactionPlan,
} from "./build-approval.js";

import {
  buildSellTransactionPlan,
} from "./build-sell.js";

import {
  liveAccount,
  livePublicClient,
} from "./live-client.js";

import {
  sendLiveTransactionPlan,
} from "./live-transaction-sender.js";

import type {
  PaperPosition,
} from "../../types.js";

import type {
  StrategyConfig,
} from "../../strategies/types.js";

export interface LiveSellResult {
  transactionHash:
    `0x${string}`;

  approvalTransactionHash:
    | `0x${string}`
    | null;

  slippagePercent:
    number;

  expectedBaseAmount:
    number;

  blockNumber:
    bigint;
}

async function ensureAllowance(params: {
  position:
    PaperPosition;

  requiredAmountRaw:
    bigint;
}): Promise<`0x${string}` | null> {
  const allowance =
    await livePublicClient.readContract({
      address:
        params.position
          .tokenAddress,

      abi:
        ERC20_EXECUTION_ABI,

      functionName:
        "allowance",

      args: [
        liveAccount.address,
        PANCAKE_V2_ROUTER,
      ],
    });

  if (
    allowance >=
    params.requiredAmountRaw
  ) {
    return null;
  }

  const approvalPlan =
    buildApprovalTransactionPlan({
      tokenAddress:
        params.position
          .tokenAddress,

      owner:
        liveAccount.address,

      amount:
        maxUint256,
    });

  const approval =
    await sendLiveTransactionPlan(
      approvalPlan
    );

  return approval.hash;
}

export async function executeLiveSell(params: {
  position:
    PaperPosition;

  strategy:
    StrategyConfig;

  tokenAmount:
    number;
}): Promise<LiveSellResult> {
  /*
   * Force evaluation of the configured live account rather than
   * the optional shadow account.
   */
  void getShadowAccount;

  const attempts =
    params.strategy
      .sellSlippageAttempts;

  let approvalTransactionHash:
    `0x${string}` | null =
    null;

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
      const quote =
        await quoteShadowSell({
          tokenAddress:
            params.position
              .tokenAddress,

          baseTokenAddress:
            params.position
              .baseTokenAddress,

          baseSymbol:
            params.position
              .baseSymbol,

          tokenAmount:
            params.tokenAmount,

          slippagePercent,
        });

      approvalTransactionHash =
        await ensureAllowance({
          position:
            params.position,

          requiredAmountRaw:
            quote.tokenAmountRaw,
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
      liveAccount.address,
  });

      const result =
        await sendLiveTransactionPlan(
          plan
        );

      console.log("");
      console.log(
        "LIVE TESTNET SELL CONFIRMED"
      );
      console.log(
        "-------------------------"
      );
      console.log(
        `Token     : ${params.position.tokenSymbol}`
      );
      console.log(
        `Slippage  : ${slippagePercent}%`
      );
      console.log(
        `Tx hash   : ${result.hash}`
      );
      console.log(
        `Block     : ${result.blockNumber.toString()}`
      );

      return {
        transactionHash:
          result.hash,

        approvalTransactionHash,

        slippagePercent,

        expectedBaseAmount:
          quote.expectedBaseAmount,

        blockNumber:
          result.blockNumber,
      };
    } catch (error) {
      lastError =
        error;

      if (
        index >=
        attempts.length -
        1
      ) {
        throw error;
      }

      console.warn(
        `Live sell failed at ${slippagePercent}% slippage. Retrying with ${attempts[index + 1]}%.`
      );
    }
  }

  throw (
    lastError ??
    new Error(
      "Live sell failed."
    )
  );
}
