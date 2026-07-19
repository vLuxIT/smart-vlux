import {
  liquidityLockRiskConfig,
} from "../../config/risk-config.js";

import type {
  Address,
} from "../../types.js";

import {
  supportedLiquidityLockers,
} from "./locker-registry.js";

import type {
  LiquidityLockReport,
} from "./types.js";

function disabledReport(
  pairAddress: Address
): LiquidityLockReport {
  return {
    checkEnabled: false,
    verified: true,
    status: "disabled",
    decision: "PASS",
    locker: null,
    lockerAddress: null,
    pairAddress,
    totalLpSupply: null,
    lockedLpAmount: 0n,
    lockedPercent: null,
    minimumRequiredPercent:
      liquidityLockRiskConfig.minimumLockedPercent,
    unlockTime: null,
    locks: [],
    reason:
      "Liquidity lock verification is disabled by configuration.",
  };
}

function unknownReport(
  pairAddress: Address,
  reason: string
): LiquidityLockReport {
  return {
    checkEnabled: true,
    verified: false,
    status: "unknown",
    decision: "FAIL",
    locker: null,
    lockerAddress: null,
    pairAddress,
    totalLpSupply: null,
    lockedLpAmount: 0n,
    lockedPercent: null,
    minimumRequiredPercent:
      liquidityLockRiskConfig.minimumLockedPercent,
    unlockTime: null,
    locks: [],
    reason,
  };
}

export async function verifyLiquidityLock(
  pairAddress: Address
): Promise<LiquidityLockReport> {
  if (!liquidityLockRiskConfig.enabled) {
    return disabledReport(pairAddress);
  }

  const results = await Promise.all(
    supportedLiquidityLockers.map((locker) =>
      locker.verifyLock(
        pairAddress,
        undefined,
        liquidityLockRiskConfig.minimumLockedPercent
      )
    )
  );

  const verified = results.find(
    (result) => result.verified
  );

  if (verified) {
    return verified;
  }

  const insufficient = results.find(
    (result) => result.status === "insufficient"
  );

  if (insufficient) {
    return insufficient;
  }

  const knownUnlocked = results.find(
    (result) => result.status === "unlocked"
  );

  if (knownUnlocked) {
    return knownUnlocked;
  }

  return unknownReport(
    pairAddress,
    results
      .map((result) => result.reason)
      .join(" | ") ||
      "No supported locker verified this LP token."
  );
}

function formatPercent(
  value: number | null
): string {
  return value === null
    ? "N/A"
    : `${value.toFixed(4)}%`;
}

export function formatLiquidityLockReport(
  report: LiquidityLockReport
): string {
  const status =
    report.status === "disabled"
      ? "○ DISABLED"
      : report.verified
        ? "✓ VERIFIED"
        : report.status === "insufficient"
          ? "✗ INSUFFICIENT"
          : "✗ UNKNOWN";

  const locker =
    report.locker ?? "N/A";

  return [
    "Liquidity Lock",
    "",
    "Check:",
    report.checkEnabled
      ? "ENABLED"
      : "DISABLED",
    "",
    "Status:",
    status,
    "",
    "Locker:",
    locker,
    "",
    "Locked LP:",
    formatPercent(report.lockedPercent),
    "",
    "Minimum Required:",
    `${report.minimumRequiredPercent}%`,
    "",
    "Decision:",
    report.decision,
    "",
    "Reason:",
    report.reason,
  ].join("\n");
}
