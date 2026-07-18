import type {
  Hex,
} from "viem";

const PRIVATE_KEY_PATTERN =
  /^0x[a-fA-F0-9]{64}$/;

function requireEnv(
  name: string
): string {
  const value =
    process.env[name]?.trim();

  if (!value) {
    throw new Error(
      `Missing environment variable: ${name}`
    );
  }

  return value;
}

function readPrivateKey():
  Hex {
  const value =
    requireEnv(
      "PRIVATE_KEY"
    );

  if (
    !PRIVATE_KEY_PATTERN.test(
      value
    )
  ) {
    throw new Error(
      "PRIVATE_KEY must be a 0x-prefixed 32-byte key."
    );
  }

  return value as Hex;
}

export const liveEnv = {
  rpcUrl:
    requireEnv(
      "BSC_RPC_URL"
    ),

  privateKey:
    readPrivateKey(),

  /*
   * This first live milestone is deliberately restricted to
   * BSC Testnet. Switching only the RPC URL to mainnet will
   * fail the chain guard rather than spending real funds.
   */
  allowedChainId:
    56,

  confirmations:
    1,
} as const;
