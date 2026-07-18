import {
  createPublicClient,
  http,
} from "viem";

import { bsc } from "viem/chains";

import { env } from "../config/env.js";

export const publicClient = createPublicClient({
  chain: bsc,

  transport: http(env.BSC_RPC_URL, {
    timeout: 30_000,
    retryCount: 3,
    retryDelay: 1_000,
  }),

  pollingInterval: 3_000,
});