import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  BSC_RPC_URL: z.string().url(),

  TRADING_MODE: z
    .enum(["paper", "live", "shadow"])
    .default("paper"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(parsed.error.flatten());
  throw new Error("Invalid environment configuration.");
}

export const env = parsed.data;

export type TradingMode =
  typeof env.TRADING_MODE;