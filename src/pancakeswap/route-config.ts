import type {
  Address,
} from "../types.js";

const ADDRESS_PATTERN =
  /^0x[a-fA-F0-9]{40}$/;

/*
 * Mainnet WBNB default.
 *
 * For BSC Testnet, set:
 * WBNB_ADDRESS=0xae13d989dac2f0debff460ac112a837c89baa7cd
 */
const DEFAULT_WBNB_ADDRESS =
  "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c";

function readAddress(
  name: string,
  fallback: string
): Address {
  const value =
    process.env[name]?.trim() ??
    fallback;

  if (!ADDRESS_PATTERN.test(value)) {
    throw new Error(
      `${name} must be a valid EVM address.`
    );
  }

  return value as Address;
}

export const WBNB_ADDRESS =
  readAddress(
    "WBNB_ADDRESS",
    DEFAULT_WBNB_ADDRESS
  );
