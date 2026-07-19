/**
 * Raydium LaunchLab pool account layout.
 * Mirrors the canonical LaunchpadPool layout from Raydium SDK V2.
 * Integer values are little-endian.
 */
export const LAUNCHLAB_POOL_ACCOUNT_SIZE = 429;

export const LAUNCHLAB_POOL_OFFSETS = {
  discriminator: 0,
  epoch: 8,
  bump: 16,
  status: 17,
  mintDecimalsA: 18,
  mintDecimalsB: 19,
  migrateType: 20,
  supply: 21,
  totalSellA: 29,
  virtualA: 37,
  virtualB: 45,
  realA: 53,
  realB: 61,
  totalFundRaisingB: 69,
  protocolFee: 77,
  platformFee: 85,
  migrateFee: 93,
  vestingTotalLockedAmount: 101,
  vestingCliffPeriod: 109,
  vestingUnlockPeriod: 117,
  vestingStartTime: 125,
  vestingTotalAllocatedShare: 133,
  configId: 141,
  platformId: 173,
  mintA: 205,
  mintB: 237,
  vaultA: 269,
  vaultB: 301,
  creator: 333,
  mintProgramFlag: 365,
  cpmmCreatorFeeOn: 366,
  platformVestingShare: 367,
  reserved: 375,
} as const;

export function assertLaunchLabPoolBuffer(data: Buffer): void {
  if (data.length < LAUNCHLAB_POOL_ACCOUNT_SIZE) {
    throw new Error(
      `Invalid LaunchLab pool account size: received ${data.length} bytes, expected at least ${LAUNCHLAB_POOL_ACCOUNT_SIZE}.`
    );
  }
}
