import type {
  Address,
} from "../types.js";

const ADDRESS_PATTERN =
  /^0x[a-fA-F0-9]{40}$/;

export function getShadowAccount():
  Address | null {
  const value =
    process.env.SHADOW_ACCOUNT_ADDRESS
      ?.trim();

  if (!value) {
    return null;
  }

  if (!ADDRESS_PATTERN.test(value)) {
    throw new Error(
      "SHADOW_ACCOUNT_ADDRESS must be a valid 0x-prefixed EVM address."
    );
  }

  return value as Address;
}
