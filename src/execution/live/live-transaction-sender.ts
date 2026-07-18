import type {
  Hash,
} from "viem";

import {
  liveEnv,
} from "../../config/live-env.js";

import {
  assertLiveChain,
  liveAccount,
  livePublicClient,
  liveWalletClient,
} from "./live-client.js";

import type {
  ContractTransactionPlan,
} from "./types.js";

export interface LiveTransactionResult {
  hash: Hash;
  blockNumber: bigint;
  gasUsed: bigint;
  effectiveGasPrice: bigint;
}

export async function sendLiveTransactionPlan(
  plan: ContractTransactionPlan
): Promise<LiveTransactionResult> {
  await assertLiveChain();

  const request = {
    account:
      liveAccount,

    to:
      plan.to,

    data:
      plan.data,

    ...(plan.value > 0n
      ? {
          value:
            plan.value,
        }
      : {}),
  } as const;

  /*
   * Simulate the exact calldata immediately before sending.
   */
  await livePublicClient.call({
    account:
      liveAccount.address,

    to:
      request.to,

    data:
      request.data,

    ...(
      plan.value > 0n
        ? {
            value:
              plan.value,
          }
        : {}
    ),
  });

  const estimatedGas =
    await livePublicClient.estimateGas({
      account:
        liveAccount.address,

      to:
        request.to,

      data:
        request.data,

      ...(
        plan.value > 0n
          ? {
              value:
                plan.value,
            }
          : {}
      ),
    });

  const hash =
    await liveWalletClient.sendTransaction({
      ...request,

      /*
       * Small testnet safety margin.
       */
      gas:
        (
          estimatedGas *
          120n
        ) /
        100n,
    });

  const receipt =
    await livePublicClient.waitForTransactionReceipt({
      hash,

      confirmations:
        liveEnv.confirmations,
    });

  if (
    receipt.status !==
    "success"
  ) {
    throw new Error(
      `Transaction reverted: ${hash}`
    );
  }

  return {
    hash,

    blockNumber:
      receipt.blockNumber,

    gasUsed:
      receipt.gasUsed,

    effectiveGasPrice:
      receipt.effectiveGasPrice,
  };
}
