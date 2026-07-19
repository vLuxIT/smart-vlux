import type { PublicKey } from "@solana/web3.js";

export type LaunchLabPoolPhase =
  | "bonding"
  | "migrating"
  | "migrated"
  | "unknown";

export interface LaunchLabVestingSchedule {
  totalLockedAmount: bigint;
  cliffPeriod: bigint;
  unlockPeriod: bigint;
  startTime: bigint;
  totalAllocatedShare: bigint;
}

export interface LaunchLabPoolState {
  address: PublicKey;
  owner: PublicKey;
  lamports: number;
  slot: number;

  epoch: bigint;
  bump: number;
  rawStatus: number;
  phase: LaunchLabPoolPhase;
  mintDecimalsA: number;
  mintDecimalsB: number;
  migrateType: number;

  supply: bigint;
  totalSellA: bigint;
  virtualA: bigint;
  virtualB: bigint;
  realA: bigint;
  realB: bigint;
  totalFundRaisingB: bigint;
  protocolFee: bigint;
  platformFee: bigint;
  migrateFee: bigint;

  vestingSchedule: LaunchLabVestingSchedule;

  configId: PublicKey;
  platformId: PublicKey;
  mintA: PublicKey;
  mintB: PublicKey;
  vaultA: PublicKey;
  vaultB: PublicKey;
  creator: PublicKey;

  mintProgramFlag: number;
  cpmmCreatorFeeOn: number;
  platformVestingShare: bigint;

  priceInQuote: number | null;
  bondingProgressPercent: number | null;
}

export interface FetchLaunchLabStateOptions {
  commitment?: "processed" | "confirmed" | "finalized";
  expectedProgramId?: PublicKey;
}
