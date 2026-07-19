function readBooleanEnv(
  name: string,
  fallback: boolean
): boolean {
  const value = process.env[name];

  if (value === undefined) {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();

  if (["true", "1", "yes", "on"].includes(normalized)) {
    return true;
  }

  if (["false", "0", "no", "off"].includes(normalized)) {
    return false;
  }

  throw new Error(
    `${name} must be true/false, 1/0, yes/no, or on/off.`
  );
}

function readPercentEnv(
  name: string,
  fallback: number
): number {
  const value = process.env[name];

  if (value === undefined) {
    return fallback;
  }

  const parsed = Number(value);

  if (
    !Number.isFinite(parsed) ||
    parsed < 0 ||
    parsed > 100
  ) {
    throw new Error(
      `${name} must be a number between 0 and 100.`
    );
  }

  return parsed;
}

export interface LiquidityLockRiskConfig {
  enabled: boolean;
  minimumLockedPercent: number;
}

export const liquidityLockRiskConfig: LiquidityLockRiskConfig = {
  enabled: readBooleanEnv(
    "ENABLE_LIQUIDITY_LOCK_CHECK",
    true
  ),

  minimumLockedPercent: readPercentEnv(
    "MIN_LP_LOCK_PERCENT",
    10
  ),
};
