import {
  publicClient,
} from "../../blockchain/client.js";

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
  buildApprovalTransactionPlan,
  simulateTransactionPlan,
} from "../live/index.js";

import type {
  Address,
} from "../../types.js";

import type {
  ShadowApprovalResult,
} from "./types.js";

export async function prepareShadowApproval(params: {
  tokenAddress: Address;
  requiredAmountRaw: bigint;
}): Promise<ShadowApprovalResult> {
  const owner =
    getShadowAccount();

  if (!owner) {
    const plan =
      buildApprovalTransactionPlan({
        tokenAddress:
          params.tokenAddress,

        owner:
          null,
      });

    return {
      required:
        true,

      currentAllowanceRaw:
        null,

      plan,

      simulation:
        await simulateTransactionPlan(
          plan
        ),
    };
  }

  const allowance =
    await publicClient.readContract({
      address:
        params.tokenAddress,

      abi:
        ERC20_EXECUTION_ABI,

      functionName:
        "allowance",

      args: [
        owner,
        PANCAKE_V2_ROUTER,
      ],
    });

  if (
    allowance >=
    params.requiredAmountRaw
  ) {
    return {
      required:
        false,

      currentAllowanceRaw:
        allowance,

      plan:
        null,

      simulation:
        null,
    };
  }

  const plan =
    buildApprovalTransactionPlan({
      tokenAddress:
        params.tokenAddress,

      owner,
    });

  const simulation =
    await simulateTransactionPlan(
      plan
    );

  return {
    required:
      true,

    currentAllowanceRaw:
      allowance,

    plan,
    simulation,
  };
}
