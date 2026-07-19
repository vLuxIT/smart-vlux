import { PublicKey } from "@solana/web3.js";

/**
 * Official Raydium LaunchLab program IDs.
 *
 * Mainnet:
 * LanMV9sAd7wArD4vJFi2qDdfnVhFxYSUg6eADduJ3uj
 *
 * Devnet:
 * DRay6fNdQ5J82H7xV6uq2aV3mNrUZ1J4PgSKsWgptcm6
 */
export const RAYDIUM_LAUNCHLAB_MAINNET_PROGRAM_ID =
  new PublicKey(
    "LanMV9sAd7wArD4vJFi2qDdfnVhFxYSUg6eADduJ3uj"
  );

export const RAYDIUM_LAUNCHLAB_DEVNET_PROGRAM_ID =
  new PublicKey(
    "DRay6fNdQ5J82H7xV6uq2aV3mNrUZ1J4PgSKsWgptcm6"
  );

/**
 * An environment override is supported, but mainnet is the safe default for
 * the current sniper configuration.
 */
export const RAYDIUM_LAUNCHLAB_PROGRAM_ID =
  new PublicKey(
    process.env.SOLANA_LAUNCHLAB_PROGRAM_ID?.trim() ||
      RAYDIUM_LAUNCHLAB_MAINNET_PROGRAM_ID.toBase58()
  );

export const SOLANA_DEFAULT_FINALITY =
  "confirmed" as const;
