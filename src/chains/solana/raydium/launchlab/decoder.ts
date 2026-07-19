import { PublicKey } from "@solana/web3.js";
import {
  LAUNCHLAB_POOL_OFFSETS,
  assertLaunchLabPoolBuffer,
} from "./layout.js";
import type {
  LaunchLabPoolPhase,
  LaunchLabPoolState,
  LaunchLabVestingSchedule,
} from "./types.js";

function readU64(data: Buffer, offset: number): bigint {
  return data.readBigUInt64LE(offset);
}

function readPublicKey(data: Buffer, offset: number): PublicKey {
  return new PublicKey(data.subarray(offset, offset + 32));
}

function toUiAmount(amount: bigint, decimals: number): number {
  return Number(amount) / 10 ** decimals;
}

function derivePhase(
  rawStatus: number,
  realA: bigint,
  realB: bigint
): LaunchLabPoolPhase {
  if (realA > 0n && realB > 0n) return "bonding";
  if (rawStatus === 0) return "bonding";
  if (rawStatus === 1) return "migrating";
  if (rawStatus >= 2) return "migrated";
  return "unknown";
}

function calculatePriceInQuote(params: {
  virtualA: bigint;
  virtualB: bigint;
  mintDecimalsA: number;
  mintDecimalsB: number;
}): number | null {
  const uiA = toUiAmount(params.virtualA, params.mintDecimalsA);
  const uiB = toUiAmount(params.virtualB, params.mintDecimalsB);

  if (!Number.isFinite(uiA) || !Number.isFinite(uiB) || uiA <= 0) {
    return null;
  }

  return uiB / uiA;
}

function calculateBondingProgress(params: {
  supply: bigint;
  totalSellA: bigint;
}): number | null {
  if (params.supply <= 0n) return null;

  const scaled = (params.totalSellA * 1_000_000n) / params.supply;
  const percentage = Number(scaled) / 10_000;
  return Math.max(0, Math.min(100, percentage));
}

export interface DecodeLaunchLabPoolContext {
  address: PublicKey;
  owner: PublicKey;
  lamports: number;
  slot: number;
}

export function decodeLaunchLabPoolAccount(
  data: Buffer,
  context: DecodeLaunchLabPoolContext
): LaunchLabPoolState {
  assertLaunchLabPoolBuffer(data);
  const o = LAUNCHLAB_POOL_OFFSETS;

  const epoch = readU64(data, o.epoch);
  const bump = data.readUInt8(o.bump);
  const rawStatus = data.readUInt8(o.status);
  const mintDecimalsA = data.readUInt8(o.mintDecimalsA);
  const mintDecimalsB = data.readUInt8(o.mintDecimalsB);
  const migrateType = data.readUInt8(o.migrateType);

  const supply = readU64(data, o.supply);
  const totalSellA = readU64(data, o.totalSellA);
  const virtualA = readU64(data, o.virtualA);
  const virtualB = readU64(data, o.virtualB);
  const realA = readU64(data, o.realA);
  const realB = readU64(data, o.realB);
  const totalFundRaisingB = readU64(data, o.totalFundRaisingB);
  const protocolFee = readU64(data, o.protocolFee);
  const platformFee = readU64(data, o.platformFee);
  const migrateFee = readU64(data, o.migrateFee);

  const vestingSchedule: LaunchLabVestingSchedule = {
    totalLockedAmount: readU64(data, o.vestingTotalLockedAmount),
    cliffPeriod: readU64(data, o.vestingCliffPeriod),
    unlockPeriod: readU64(data, o.vestingUnlockPeriod),
    startTime: readU64(data, o.vestingStartTime),
    totalAllocatedShare: readU64(data, o.vestingTotalAllocatedShare),
  };

  return {
    address: context.address,
    owner: context.owner,
    lamports: context.lamports,
    slot: context.slot,
    epoch,
    bump,
    rawStatus,
    phase: derivePhase(rawStatus, realA, realB),
    mintDecimalsA,
    mintDecimalsB,
    migrateType,
    supply,
    totalSellA,
    virtualA,
    virtualB,
    realA,
    realB,
    totalFundRaisingB,
    protocolFee,
    platformFee,
    migrateFee,
    vestingSchedule,
    configId: readPublicKey(data, o.configId),
    platformId: readPublicKey(data, o.platformId),
    mintA: readPublicKey(data, o.mintA),
    mintB: readPublicKey(data, o.mintB),
    vaultA: readPublicKey(data, o.vaultA),
    vaultB: readPublicKey(data, o.vaultB),
    creator: readPublicKey(data, o.creator),
    mintProgramFlag: data.readUInt8(o.mintProgramFlag),
    cpmmCreatorFeeOn: data.readUInt8(o.cpmmCreatorFeeOn),
    platformVestingShare: readU64(data, o.platformVestingShare),
    priceInQuote: calculatePriceInQuote({
      virtualA,
      virtualB,
      mintDecimalsA,
      mintDecimalsB,
    }),
    bondingProgressPercent: calculateBondingProgress({ supply, totalSellA }),
  };
}
