import {
  Connection,
  PublicKey,
  type Finality,
} from "@solana/web3.js";

import {
  RAYDIUM_LAUNCHLAB_PROGRAM_ID,
  SOLANA_DEFAULT_FINALITY,
} from "../../raydium/launchlab/constants.js";

import {
  fetchLaunchLabState,
} from "../../raydium/launchlab/state.js";

import type {
  LaunchLabPoolState,
} from "../../raydium/launchlab/types.js";

export type LaunchVerificationStatus =
  | "VERIFIED"
  | "UNKNOWN";

export type BondingCurveStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "UNKNOWN";

export interface CompatibleLaunchEvent {
  poolAddress?: PublicKey | string;
  pool?: PublicKey | string;
  poolId?: PublicKey | string;

  bondingCurve?: PublicKey | string;
  bondingCurveAddress?: PublicKey | string;
  curveAddress?: PublicKey | string;

  signature?: string;
  transactionSignature?: string;
  transactionHash?: string;
}

export interface RaydiumLaunchLabVerificationInput {
  /**
   * Optional because the existing opportunity scanner does not pass a client.
   * When omitted, the verifier creates one from SOLANA_RPC_URL.
   */
  connection?: Connection;
  launch?: CompatibleLaunchEvent;

  poolAddress?: PublicKey | string;
  signature?: string;
  commitment?: Finality;

  /**
   * Kept for compatibility with the existing opportunity scanner.
   * The verifier now prefers decoded on-chain LaunchLab reserves.
   */
  baseReserve?: number | null;
  quoteReserve?: number | null;
  tokenReserve?: number | null;
}

export interface RaydiumLaunchLabVerificationReport {
  status: LaunchVerificationStatus;
  verified: boolean;
  decision: "PASS" | "FAIL";
  source: "Raydium LaunchLab";

  programAddress: string;
  bondingCurveStatus: BondingCurveStatus;
  checkedAt: number;

  programId: string;
  poolAddress: string | null;
  signature: string;
  phase: LaunchLabPoolState["phase"] | null;
  bondingCurveActive: boolean;
  poolState: LaunchLabPoolState | null;
  reason: string;
}

function toAddressString(
  value: PublicKey | string | undefined
): string | null {
  if (!value) {
    return null;
  }

  return typeof value === "string"
    ? value
    : value.toBase58();
}

function resolvePoolAddress(
  input: RaydiumLaunchLabVerificationInput
): PublicKey | string | null {
  return (
    input.poolAddress ??
    input.launch?.poolAddress ??
    input.launch?.pool ??
    input.launch?.poolId ??
    input.launch?.bondingCurveAddress ??
    input.launch?.bondingCurve ??
    input.launch?.curveAddress ??
    null
  );
}

function resolveSignature(
  input: RaydiumLaunchLabVerificationInput
): string | undefined {
  return (
    input.signature ??
    input.launch?.signature ??
    input.launch?.transactionSignature ??
    input.launch?.transactionHash
  );
}

function failedReport(params: {
  poolAddress: PublicKey | string | null;
  signature?: string;
  reason: string;
}): RaydiumLaunchLabVerificationReport {
  const programAddress =
    RAYDIUM_LAUNCHLAB_PROGRAM_ID.toBase58();

  return {
    status: "UNKNOWN",
    verified: false,
    decision: "FAIL",
    source: "Raydium LaunchLab",

    programAddress,
    bondingCurveStatus: "UNKNOWN",
    checkedAt: Date.now(),

    programId: programAddress,
    poolAddress:
      params.poolAddress === null
        ? null
        : toAddressString(params.poolAddress),
    signature: params.signature ?? "",
    phase: null,
    bondingCurveActive: false,
    poolState: null,
    reason: params.reason,
  };
}

async function verifyLaunchTransaction(params: {
  connection: Connection;
  signature: string;
  commitment: Finality;
}): Promise<string | null> {
  const transaction =
    await params.connection.getParsedTransaction(
      params.signature,
      {
        commitment: params.commitment,
        maxSupportedTransactionVersion: 0,
      }
    );

  if (!transaction) {
    return "Launch transaction could not be fetched.";
  }

  if (transaction.meta?.err) {
    return "Launch transaction failed on-chain.";
  }

  const invokedLaunchLab =
    transaction.transaction.message.accountKeys.some(
      ({ pubkey }) =>
        pubkey.equals(
          RAYDIUM_LAUNCHLAB_PROGRAM_ID
        )
    );

  if (!invokedLaunchLab) {
    return (
      "Transaction did not reference the configured " +
      "Raydium LaunchLab program."
    );
  }

  return null;
}

function hasUsableReserves(
  state: LaunchLabPoolState
): boolean {
  return (
    state.virtualA > 0n &&
    state.virtualB > 0n &&
    (state.realA > 0n || state.realB > 0n)
  );
}

function resolveConnection(
  input: RaydiumLaunchLabVerificationInput
): Connection {
  if (input.connection) {
    return input.connection;
  }

  const rpcUrl =
    process.env.SOLANA_RPC_URL?.trim() ||
    process.env.SOLANA_RPC_ENDPOINT?.trim();

  if (!rpcUrl) {
    throw new Error(
      "Missing SOLANA_RPC_URL. Provide input.connection or configure the Solana RPC URL."
    );
  }

  return new Connection(
    rpcUrl,
    SOLANA_DEFAULT_FINALITY
  );
}

export async function verifyRaydiumLaunchLab(
  input: RaydiumLaunchLabVerificationInput
): Promise<RaydiumLaunchLabVerificationReport> {
  const commitment =
    input.commitment ??
    SOLANA_DEFAULT_FINALITY;

  const poolAddress =
    resolvePoolAddress(input);

  const signature =
    resolveSignature(input);

  if (!poolAddress) {
    return failedReport({
      poolAddress: null,
      signature,
      reason:
        "The detected launch did not include a LaunchLab pool or bonding-curve account address.",
    });
  }

  try {
    const connection =
      resolveConnection(input);

    if (signature) {
      const transactionFailure =
        await verifyLaunchTransaction({
          connection,
          signature,
          commitment,
        });

      if (transactionFailure) {
        return failedReport({
          poolAddress,
          signature,
          reason: transactionFailure,
        });
      }
    }

    const state = await fetchLaunchLabState(
      connection,
      poolAddress,
      {
        commitment,
        expectedProgramId:
          RAYDIUM_LAUNCHLAB_PROGRAM_ID,
      }
    );

    if (state.mintA.equals(state.mintB)) {
      return failedReport({
        poolAddress,
        signature,
        reason:
          "LaunchLab pool contains identical base and quote mints.",
      });
    }

    if (state.vaultA.equals(state.vaultB)) {
      return failedReport({
        poolAddress,
        signature,
        reason:
          "LaunchLab pool contains identical vault addresses.",
      });
    }

    if (!hasUsableReserves(state)) {
      return failedReport({
        poolAddress,
        signature,
        reason:
          "LaunchLab state decoded, but usable bonding-curve reserves were not found.",
      });
    }

    const bondingCurveActive =
      state.phase === "bonding";

    const programAddress =
      RAYDIUM_LAUNCHLAB_PROGRAM_ID.toBase58();

    return {
      status: "VERIFIED",
      verified: true,
      decision: "PASS",
      source: "Raydium LaunchLab",

      programAddress,
      bondingCurveStatus:
        bondingCurveActive
          ? "ACTIVE"
          : "INACTIVE",
      checkedAt: Date.now(),

      programId: programAddress,
      poolAddress:
        state.address.toBase58(),
      signature: signature ?? "",
      phase: state.phase,
      bondingCurveActive,
      poolState: state,
      reason: bondingCurveActive
        ? "LaunchLab ownership, state, vaults, and bonding-curve reserves were verified on-chain."
        : `LaunchLab ownership and state were verified on-chain; current phase is ${state.phase}.`,
    };
  } catch (error) {
    const reason =
      error instanceof Error
        ? error.message
        : String(error);

    return failedReport({
      poolAddress,
      signature,
      reason:
        `Raydium LaunchLab verification failed: ${reason}`,
    });
  }
}

export function formatLaunchVerificationReport(
  report: RaydiumLaunchLabVerificationReport
): string {
  return [
    "Launch Verification",
    "",
    "Status:",
    report.verified
      ? "✓ VERIFIED"
      : "✗ UNKNOWN",
    "",
    "Source:",
    report.source,
    "",
    "Program:",
    report.programAddress,
    "",
    "Pool:",
    report.poolAddress ?? "UNKNOWN",
    "",
    "Phase:",
    report.phase?.toUpperCase() ?? "UNKNOWN",
    "",
    "Bonding Curve:",
    report.bondingCurveStatus,
    "",
    "Decision:",
    report.decision,
    "",
    "Reason:",
    report.reason,
  ].join("\n");
}

export const formatSolanaLaunchVerification =
  formatLaunchVerificationReport;
