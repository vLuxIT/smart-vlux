import {
  connectSolana,
  disconnectSolana,
} from "./client.js";

import {
  startSolanaWebsocket,
} from "./websocket.js";

import {
  detectRaydiumLaunch,
} from "./launch-detector.js";

import {
  analyzeSolanaOpportunity,
} from "./opportunity-scanner.js";

import {
  startRaydiumLaunchLabListener,
} from "./raydium/index.js";

import type {
  SolanaConnectionConfig,
  SolanaLaunchEvent,
} from "./types.js";

import type {
  SolanaOpportunityCandidate,
} from "./opportunity-scanner.js";

export interface StartSolanaParams {
  config?: SolanaConnectionConfig;

  onLaunchDetected?: (
    event: SolanaLaunchEvent
  ) => Promise<void> | void;

  onOpportunityDetected?: (
    opportunity: SolanaOpportunityCandidate
  ) => Promise<void> | void;
}

export function startSolana(
  params: StartSolanaParams = {}
): () => void {
  const config =
    params.config ?? {
      rpcUrl:
        process.env.SOLANA_RPC_URL ??
        "https://api.mainnet-beta.solana.com",

      wsUrl:
        process.env.SOLANA_WS_URL ??
        "wss://api.mainnet-beta.solana.com",
    };

  connectSolana(
    config
  );

  const websocket =
    startSolanaWebsocket();

  const launchLabListener =
    startRaydiumLaunchLabListener({
      onActivity:
        async (activity) => {
          const launches =
            await detectRaydiumLaunch(
              activity
            );

          for (
            const launch of
            launches
          ) {
            console.log(
              [
                "RAYDIUM LAUNCH DETECTED",
                `mint=${launch.mintAddress}`,
                `slot=${launch.slot}`,
                `signature=${launch.signature}`,
              ].join(" | ")
            );

            await params
              .onLaunchDetected?.(
                launch
              );

            try {
              const opportunity =
                await analyzeSolanaOpportunity(
                  launch
                );

              if (!opportunity) {
                console.log(
                  [
                    "SOLANA OPPORTUNITY REJECTED",
                    `mint=${launch.mintAddress}`,
                    "reason=launch verification failed",
                  ].join(" | ")
                );

                continue;
              }

              console.log(
                [
                  "SOLANA OPPORTUNITY ANALYZED",
                  `mint=${opportunity.mintAddress}`,
                  `supply=${opportunity.token.totalSupply ?? "unknown"}`,
                  `liquidityUsd=${opportunity.liquidity.liquidityUsd ?? "unavailable"}`,
                  `priceUsd=${opportunity.valuation.tokenPriceUsd ?? "unavailable"}`,
                  `launchVerified=${opportunity.launchVerification.verified}`,
                  `ready=${opportunity.readyForScoring}`,
                ].join(" | ")
              );

              await params
                .onOpportunityDetected?.(
                  opportunity
                );
            } catch (error) {
              console.error(
                "Solana opportunity analysis failed:",
                error instanceof Error
                  ? error.message
                  : error
              );
            }
          }
        },
    });

  console.log(
    "🟣 Solana started."
  );

  return () => {
    void launchLabListener
      .stop()
      .catch(
        (error) => {
          console.error(
            "Failed to stop Raydium LaunchLab listener:",
            error instanceof Error
              ? error.message
              : error
          );
        }
      );

    websocket.stop();

    disconnectSolana();

    console.log(
      "🟣 Solana stopped."
    );
  };
}
