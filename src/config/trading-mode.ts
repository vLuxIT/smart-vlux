export type TradingMode =
  | "paper"
  | "shadow"
  | "live";

function readTradingMode(): TradingMode {
  const value =
    (
      process.env.TRADING_MODE ??
      "paper"
    )
      .trim()
      .toLowerCase();

  if (
    value === "paper" ||
    value === "shadow" ||
    value === "live"
  ) {
    return value;
  }

  throw new Error(
    `Invalid TRADING_MODE "${value}". Use paper, shadow, or live.`
  );
}

export const tradingMode =
  readTradingMode();
