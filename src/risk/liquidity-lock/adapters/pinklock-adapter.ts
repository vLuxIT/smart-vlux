import { publicClient } from "../../../blockchain/client.js";
import type { Address } from "../../../types.js";
import type {
  LiquidityLockerAdapter,
  LiquidityLockRecord,
  LiquidityLockReport,
} from "../types.js";

export const PINKLOCK_V2_ADDRESS =
  "0x407993575c91ce7643a4d4ccacc9a98c36ee1bbe" as Address;

const BPS_DENOMINATOR = 10_000n;
const PERCENT_SCALE = 1_000_000n;

const erc20SupplyAbi = [
  {
    type: "function",
    name: "totalSupply",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

const pinkLockAbi = [
  {
    type: "function",
    name: "totalLockCountForToken",
    stateMutability: "view",
    inputs: [{ name: "token", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "getLocksForToken",
    stateMutability: "view",
    inputs: [
      { name: "token", type: "address" },
      { name: "start", type: "uint256" },
      { name: "end", type: "uint256" },
    ],
    outputs: [
      {
        name: "",
        type: "tuple[]",
        components: [
          { name: "id", type: "uint256" },
          { name: "token", type: "address" },
          { name: "owner", type: "address" },
          { name: "amount", type: "uint256" },
          { name: "lockDate", type: "uint256" },
          { name: "tgeDate", type: "uint256" },
          { name: "tgeBps", type: "uint256" },
          { name: "cycle", type: "uint256" },
          { name: "cycleBps", type: "uint256" },
          { name: "unlockedAmount", type: "uint256" },
          { name: "description", type: "string" },
        ],
      },
    ],
  },
] as const;

interface PinkLockContractRecord {
  id: bigint;
  token: Address;
  owner: Address;
  amount: bigint;
  lockDate: bigint;
  tgeDate: bigint;
  tgeBps: bigint;
  cycle: bigint;
  cycleBps: bigint;
  unlockedAmount: bigint;
  description: string;
}

function calculateFinalUnlockTime(
  lock: PinkLockContractRecord
): bigint {
  if (
    lock.cycle === 0n ||
    lock.cycleBps === 0n ||
    lock.tgeBps >= BPS_DENOMINATOR
  ) {
    return lock.tgeDate;
  }

  const remainingBps =
    BPS_DENOMINATOR - lock.tgeBps;

  const cycleCount =
    (remainingBps + lock.cycleBps - 1n) /
    lock.cycleBps;

  return lock.tgeDate + cycleCount * lock.cycle;
}

function normalizeLock(
  lock: PinkLockContractRecord
): LiquidityLockRecord {
  const remainingAmount =
    lock.amount > lock.unlockedAmount
      ? lock.amount - lock.unlockedAmount
      : 0n;

  return {
    lockId: lock.id,
    token: lock.token,
    owner: lock.owner,
    amount: lock.amount,
    unlockedAmount: lock.unlockedAmount,
    remainingAmount,
    lockDate: lock.lockDate,
    unlockTime: calculateFinalUnlockTime(lock),
    description: lock.description,
  };
}

function calculateLockedPercent(
  lockedAmount: bigint,
  totalSupply: bigint
): number | null {
  if (totalSupply <= 0n) {
    return null;
  }

  const scaled =
    (lockedAmount * 100n * PERCENT_SCALE) /
    totalSupply;

  return Number(scaled) / Number(PERCENT_SCALE);
}

function failedReport(params: {
  pairAddress: Address;
  status: LiquidityLockReport["status"];
  reason: string;
  minimumRequiredPercent: number;
  totalLpSupply?: bigint | null;
  lockedLpAmount?: bigint;
  lockedPercent?: number | null;
  locks?: LiquidityLockRecord[];
}): LiquidityLockReport {
  return {
    checkEnabled: true,
    verified: false,
    status: params.status,
    decision: "FAIL",
    locker: "PinkLock",
    lockerAddress: PINKLOCK_V2_ADDRESS,
    pairAddress: params.pairAddress,
    totalLpSupply: params.totalLpSupply ?? null,
    lockedLpAmount: params.lockedLpAmount ?? 0n,
    lockedPercent: params.lockedPercent ?? null,
    minimumRequiredPercent:
      params.minimumRequiredPercent,
    unlockTime: null,
    locks: params.locks ?? [],
    reason: params.reason,
  };
}

export const pinkLockAdapter: LiquidityLockerAdapter = {
  name: "PinkLock",
  address: PINKLOCK_V2_ADDRESS,

  async verifyLock(
    pairAddress: Address,
    nowSeconds = BigInt(Math.floor(Date.now() / 1_000)),
    minimumLockedPercent = 10
  ): Promise<LiquidityLockReport> {
    try {
      const [count, totalLpSupply] = await Promise.all([
        publicClient.readContract({
          address: PINKLOCK_V2_ADDRESS,
          abi: pinkLockAbi,
          functionName: "totalLockCountForToken",
          args: [pairAddress],
        }),

        publicClient.readContract({
          address: pairAddress,
          abi: erc20SupplyAbi,
          functionName: "totalSupply",
        }),
      ]);

      if (totalLpSupply <= 0n) {
        return failedReport({
          pairAddress,
          status: "unknown",
          reason: "The LP token total supply is zero.",
          minimumRequiredPercent: minimumLockedPercent,
          totalLpSupply,
        });
      }

      if (count === 0n) {
        return failedReport({
          pairAddress,
          status: "unlocked",
          reason: "No PinkLock record exists for this LP token.",
          minimumRequiredPercent: minimumLockedPercent,
          totalLpSupply,
        });
      }

      const rawLocks = await publicClient.readContract({
        address: PINKLOCK_V2_ADDRESS,
        abi: pinkLockAbi,
        functionName: "getLocksForToken",
        args: [pairAddress, 0n, count],
      });

      const locks = rawLocks.map((lock) =>
        normalizeLock(lock as PinkLockContractRecord)
      );

      const activeLocks = locks.filter(
        (lock) =>
          lock.token.toLowerCase() ===
            pairAddress.toLowerCase() &&
          lock.remainingAmount > 0n &&
          lock.unlockTime > nowSeconds
      );

      const lockedLpAmount = activeLocks.reduce(
        (sum, lock) => sum + lock.remainingAmount,
        0n
      );

      const lockedPercent = calculateLockedPercent(
        lockedLpAmount,
        totalLpSupply
      );

      if (
        activeLocks.length === 0 ||
        lockedLpAmount === 0n
      ) {
        return failedReport({
          pairAddress,
          status: "unlocked",
          reason:
            "PinkLock records exist, but no active locked LP amount remains.",
          minimumRequiredPercent: minimumLockedPercent,
          totalLpSupply,
          lockedLpAmount,
          lockedPercent,
          locks,
        });
      }

      if (
        lockedPercent === null ||
        lockedPercent < minimumLockedPercent
      ) {
        return failedReport({
          pairAddress,
          status: "insufficient",
          reason:
            `Only ${lockedPercent?.toFixed(4) ?? "unknown"}% of the LP supply is actively locked; ` +
            `${minimumLockedPercent}% is required.`,
          minimumRequiredPercent: minimumLockedPercent,
          totalLpSupply,
          lockedLpAmount,
          lockedPercent,
          locks: activeLocks,
        });
      }

      const latestUnlockTime = activeLocks.reduce(
        (latest, lock) =>
          lock.unlockTime > latest
            ? lock.unlockTime
            : latest,
        0n
      );

      return {
        checkEnabled: true,
        verified: true,
        status: "verified",
        decision: "PASS",
        locker: "PinkLock",
        lockerAddress: PINKLOCK_V2_ADDRESS,
        pairAddress,
        totalLpSupply,
        lockedLpAmount,
        lockedPercent,
        minimumRequiredPercent:
          minimumLockedPercent,
        unlockTime: Number(latestUnlockTime),
        locks: activeLocks,
        reason:
          `${lockedPercent.toFixed(4)}% of the LP supply is actively locked, ` +
          `meeting the ${minimumLockedPercent}% minimum.`,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : String(error);

      return failedReport({
        pairAddress,
        status: "unknown",
        reason:
          `PinkLock verification failed: ${message}`,
        minimumRequiredPercent:
          minimumLockedPercent,
      });
    }
  },
};
