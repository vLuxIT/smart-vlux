import { pinkLockAdapter } from "./adapters/pinklock-adapter.js";
import type { LiquidityLockerAdapter } from "./types.js";

export const supportedLiquidityLockers: readonly LiquidityLockerAdapter[] = [
  pinkLockAdapter,
];
