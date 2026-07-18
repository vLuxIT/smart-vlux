export interface PreTradeSellGateConfig {
  enableStatefulRoundTripSimulation: boolean;
  requireObservedIndependentSell: boolean;

  maxObservedSellWaitBlocks: number;
  minimumObservedSellUsd: number;
  minimumObservedSellReturnRatio: number;
  maximumPostSellLiquidityDropPercent: number;
}

function readBoolean(
  name: string,
  fallback: boolean
): boolean {
  const value =
    process.env[name]
      ?.trim()
      .toLowerCase();

  if (!value) {
    return fallback;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new Error(
    `${name} must be true or false.`
  );
}

function readPositiveNumber(
  name: string,
  fallback: number
): number {
  const raw =
    process.env[name]?.trim();

  if (!raw) {
    return fallback;
  }

  const value =
    Number(raw);

  if (
    !Number.isFinite(value) ||
    value < 0
  ) {
    throw new Error(
      `${name} must be zero or greater.`
    );
  }

  return value;
}

export const preTradeSellGateConfig:
  PreTradeSellGateConfig = {
  /*
   * Simulate the intended:
   * buy -> approve -> recovery-sized sell
   *
   * This should remain enabled by default.
   */
  enableStatefulRoundTripSimulation:
    readBoolean(
      "ENABLE_STATEFUL_SELL_SIMULATION",
      true
    ),

  /*
   * Wait for at least one unrelated wallet sell before entering.
   *
   * Disable this when you prefer maximum entry speed.
   */
  requireObservedIndependentSell:
    readBoolean(
      "REQUIRE_OBSERVED_INDEPENDENT_SELL",
      true
    ),

  maxObservedSellWaitBlocks:
    readPositiveNumber(
      "MAX_OBSERVED_SELL_WAIT_BLOCKS",
      8
    ),

  minimumObservedSellUsd:
    readPositiveNumber(
      "MINIMUM_OBSERVED_SELL_USD",
      1
    ),

  minimumObservedSellReturnRatio:
    readPositiveNumber(
      "MINIMUM_OBSERVED_SELL_RETURN_RATIO",
      0.80
    ),

  maximumPostSellLiquidityDropPercent:
    readPositiveNumber(
      "MAXIMUM_POST_SELL_LIQUIDITY_DROP_PERCENT",
      10
    ),
};

export function validatePreTradeSellGates(
  tradingMode: string
): void {
  if (
    tradingMode === "live" &&
    !preTradeSellGateConfig
      .enableStatefulRoundTripSimulation &&
    !preTradeSellGateConfig
      .requireObservedIndependentSell
  ) {
    throw new Error(
      [
        "Unsafe live configuration:",
        "both sell-safety gates are disabled.",
        "Enable ENABLE_STATEFUL_SELL_SIMULATION",
        "or REQUIRE_OBSERVED_INDEPENDENT_SELL.",
      ].join(" ")
    );
  }
}
