import type { Address } from "../../types.js";

export type LiquidityLockStatus =
  | "verified"
  | "insufficient"
  | "unlocked"
  | "unknown"
  | "disabled";

export interface LiquidityLockRecord {
  lockId: bigint;
  token: Address;
  owner: Address;
  amount: bigint;
  unlockedAmount: bigint;
  remainingAmount: bigint;
  lockDate: bigint;
  unlockTime: bigint;
  description: string;
}

export interface LiquidityLockReport {
  checkEnabled: boolean;
  verified: boolean;
  status: LiquidityLockStatus;
  decision: "PASS" | "FAIL";

  locker: string | null;
  lockerAddress: Address | null;
  pairAddress: Address;

  totalLpSupply: bigint | null;
  lockedLpAmount: bigint;
  lockedPercent: number | null;
  minimumRequiredPercent: number;

  unlockTime: number | null;
  locks: LiquidityLockRecord[];
  reason: string;
}

export interface LiquidityLockerAdapter {
  readonly name: string;
  readonly address: Address;

  verifyLock(
    pairAddress: Address,
    nowSeconds?: bigint,
    minimumLockedPercent?: number
  ): Promise<LiquidityLockReport>;
}
