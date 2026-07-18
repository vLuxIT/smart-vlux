export interface SolanaConnectionConfig {
  rpcUrl: string;
  wsUrl?: string;
}

export type SolanaLaunchSource =
  | "raydium";

export interface SolanaLaunchEvent {
  mintAddress: string;
  signature: string;
  slot: number;
  detectedAt: number;
  source: SolanaLaunchSource;

  /**
   * Token accounts inferred from the launch transaction.
   * They remain optional because older events may not contain them.
   */
  baseVaultAddress?: string;
  quoteVaultAddress?: string;
  quoteMintAddress?: string;
}
