import {
  encodeFunctionData,
  maxUint256,
} from "viem";

import {
  ERC20_EXECUTION_ABI,
} from "../../pancakeswap/erc20-abi.js";

import {
  PANCAKE_V2_ROUTER,
} from "../../pancakeswap/router-abi.js";

import type {
  Address,
} from "../../types.js";

import type {
  ContractTransactionPlan,
} from "./types.js";

export function buildApprovalTransactionPlan(params: {
  tokenAddress: Address;
  owner: Address | null;

  amount?: bigint;
}): ContractTransactionPlan {
  const amount =
    params.amount ??
    maxUint256;

  const args = [
    PANCAKE_V2_ROUTER,
    amount,
  ] as const;

  const data =
    encodeFunctionData({
      abi:
        ERC20_EXECUTION_ABI,

      functionName:
        "approve",

      args,
    });

  return {
    kind:
      "approval",

    to:
      params.tokenAddress,

    from:
      params.owner,

    functionName:
      "approve",

    args,
    data,

    value:
      0n,

    tokenAddress:
      params.tokenAddress,

    createdAt:
      Date.now(),
  };
}
