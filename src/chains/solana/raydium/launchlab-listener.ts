import type {
  Logs,
} from "@solana/web3.js";

import {
  getSolanaConnection,
} from "../client.js";

import {
  RAYDIUM_LAUNCHLAB_PROGRAM_ID,
} from "./constants.js";

export interface RaydiumLaunchLabActivity {
  signature: string;
  slot: number;
  detectedAt: number;
  logs: readonly string[];
}

export interface StartRaydiumLaunchLabListenerParams {
  onActivity?: (
    activity: RaydiumLaunchLabActivity
  ) => Promise<void> | void;
}

export interface RaydiumLaunchLabListener {
  stop(): Promise<void>;
}

export function startRaydiumLaunchLabListener(
  params: StartRaydiumLaunchLabListenerParams = {}
): RaydiumLaunchLabListener {
  const connection =
    getSolanaConnection();

  const subscriptionId =
    connection.onLogs(
      RAYDIUM_LAUNCHLAB_PROGRAM_ID,
      (
        logs: Logs,
        context
      ) => {
        if (logs.err) {
          return;
        }

        const activity:
          RaydiumLaunchLabActivity = {
            signature:
              logs.signature,

            slot:
              context.slot,

            detectedAt:
              Date.now(),

            logs:
              logs.logs,
          };

        try {
          const result =
            params.onActivity?.(
              activity
            );

          if (
            result instanceof Promise
          ) {
            void result.catch(
              (error) => {
                console.error(
                  "Raydium LaunchLab handler failed:",
                  error instanceof Error
                    ? error.message
                    : error
                );
              }
            );
          }
        } catch (error) {
          console.error(
            "Raydium LaunchLab handler failed:",
            error instanceof Error
              ? error.message
              : error
          );
        }
      },
      "confirmed"
    );

  console.log(
    "🟣 Raydium LaunchLab listener started."
  );

  return {
    async stop():
      Promise<void> {
      await connection.removeOnLogsListener(
        subscriptionId
      );

      console.log(
        "🟣 Raydium LaunchLab listener stopped."
      );
    },
  };
}
