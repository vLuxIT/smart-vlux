import {
  encodeFunctionData,
} from "viem";

import {
  PANCAKE_V2_ROUTER,
  PANCAKE_V2_ROUTER_ABI,
} from "../../pancakeswap/router-abi.js";

import type {
  Address,
  BaseAssetSymbol,
} from "../../types.js";

import type {
  ContractTransactionPlan,
} from "./types.js";

const DEFAULT_DEADLINE_SECONDS =
  60;

export function buildSellTransactionPlan(params: {
  tokenAddress: Address;
  baseTokenAddress: Address;
  baseSymbol: BaseAssetSymbol;

  /*
   * Direct or multi-hop route ending in WBNB.
   */
  path?: readonly Address[];

  amountInRaw: bigint;
  minimumAmountOutRaw: bigint;

  slippagePercent: number;

  recipient: Address | null;

  deadlineSeconds?: number;
}): ContractTransactionPlan {
  const deadline =
    BigInt(
      Math.floor(
        Date.now() / 1_000
      ) +
      (
        params.deadlineSeconds ??
        DEFAULT_DEADLINE_SECONDS
      )
    );

  const path =
    params.path ??
    [
      params.tokenAddress,
      params.baseTokenAddress,
    ];

  const args = [
    params.amountInRaw,
    params.minimumAmountOutRaw,
    [...path],
    params.recipient ??
      "0x0000000000000000000000000000000000000001",
    deadline,
  ] as const;

  const data =
    encodeFunctionData({
      abi:
        PANCAKE_V2_ROUTER_ABI,

      functionName:
        "swapExactTokensForETHSupportingFeeOnTransferTokens",

      args,
    });

  return {
    kind:
      "sell",

    to:
      PANCAKE_V2_ROUTER,

    from:
      params.recipient,

    functionName:
      "swapExactTokensForETHSupportingFeeOnTransferTokens",

    args,
    data,

    value:
      0n,

    deadline,

    tokenAddress:
      params.tokenAddress,

    baseTokenAddress:
      params.baseTokenAddress,

    baseSymbol:
      params.baseSymbol,

    amountInRaw:
      params.amountInRaw,

    minimumAmountOutRaw:
      params.minimumAmountOutRaw,

    slippagePercent:
      params.slippagePercent,

    createdAt:
      Date.now(),
  };
}
