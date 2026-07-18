import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
} from "viem";

import {
  privateKeyToAccount,
} from "viem/accounts";

import {
  liveEnv,
} from "../../config/live-env.js";

const configuredChain =
  defineChain({
    id:
      liveEnv.allowedChainId,

    name:
      "BNB Smart Chain Testnet",

    nativeCurrency: {
      name:
        "Test BNB",

      symbol:
        "tBNB",

      decimals:
        18,
    },

    rpcUrls: {
      default: {
        http: [
          liveEnv.rpcUrl,
        ],
      },
    },
  });

export const liveAccount =
  privateKeyToAccount(
    liveEnv.privateKey
  );

export const livePublicClient =
  createPublicClient({
    chain:
      configuredChain,

    transport:
      http(
        liveEnv.rpcUrl
      ),
  });

export const liveWalletClient =
  createWalletClient({
    account:
      liveAccount,

    chain:
      configuredChain,

    transport:
      http(
        liveEnv.rpcUrl
      ),
  });

export async function assertLiveChain():
  Promise<void> {
  const chainId =
    await livePublicClient.getChainId();

  if (
    chainId !==
    liveEnv.allowedChainId
  ) {
    throw new Error(
      `Live chain guard rejected chain ${chainId}. Expected BSC Testnet chain 97.`
    );
  }
}
