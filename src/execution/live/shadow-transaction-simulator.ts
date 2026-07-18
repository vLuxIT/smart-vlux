import {
  publicClient,
} from "../../blockchain/client.js";

import type {
  ContractTransactionPlan,
  ShadowSimulationResult,
} from "./types.js";

/*
 * Simulate the already-encoded transaction plan as a raw call.
 *
 * This avoids Viem's ABI-union TypeScript issue where `value`
 * is only legal for payable router functions, while the same
 * router ABI also contains nonpayable functions.
 */
export async function simulateTransactionPlan(
  plan: ContractTransactionPlan
): Promise<ShadowSimulationResult> {
  if (!plan.from) {
    return {
      attempted: false,
      success: false,

      skippedReason:
        "Set SHADOW_ACCOUNT_ADDRESS to simulate account-dependent writes.",

      error: null,
      estimatedGas: null,
    };
  }

  try {
    const transaction = {
      account: plan.from,
      to: plan.to,
      data: plan.data,

      /*
       * Only attach `value` for payable native-BNB buys.
       * Omitting it for approvals and token-based swaps keeps
       * the transaction valid and avoids the bigint/undefined
       * TypeScript error.
       */
      ...(plan.value > 0n
        ? { value: plan.value }
        : {}),
    } as const;

    /*
     * eth_call executes against current chain state without
     * broadcasting or changing balances.
     */
    await publicClient.call(
      transaction
    );

    const estimatedGas =
      await publicClient.estimateGas(
        transaction
      );

    return {
      attempted: true,
      success: true,

      skippedReason: null,
      error: null,

      estimatedGas,
    };
  } catch (error) {
    return {
      attempted: true,
      success: false,

      skippedReason: null,

      error:
        error instanceof Error
          ? error.message
          : String(error),

      estimatedGas: null,
    };
  }
}
