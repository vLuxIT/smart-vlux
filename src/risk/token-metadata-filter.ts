export interface TokenMetadataFilterResult {
  allowed: boolean;

  reason:
    | null
    | "empty_name"
    | "empty_symbol"
    | "non_ascii_name"
    | "non_ascii_symbol";
}

function readBooleanEnv(
  name: string,
  fallback: boolean
): boolean {
  const value =
    process.env[name]
      ?.trim()
      .toLowerCase();

  if (!value) {
    return fallback;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new Error(
    `${name} must be true or false.`
  );
}

/*
 * Printable ASCII only:
 * character codes 32 through 126.
 *
 * This permits ordinary English letters, numbers, spaces,
 * punctuation and symbols such as -, _, +, ., &, (, ).
 * It rejects Chinese characters, emojis and control characters.
 */
const PRINTABLE_ASCII_PATTERN =
  /^[\x20-\x7E]+$/;

export const filterNonAsciiNames =
  readBooleanEnv(
    "FILTER_NON_ASCII_NAMES",
    true
  );

export function checkTokenMetadata(params: {
  name: string;
  symbol: string;
}): TokenMetadataFilterResult {
  const name =
    params.name.trim();

  const symbol =
    params.symbol.trim();

  if (name.length === 0) {
    return {
      allowed: false,
      reason: "empty_name",
    };
  }

  if (symbol.length === 0) {
    return {
      allowed: false,
      reason: "empty_symbol",
    };
  }

  if (!filterNonAsciiNames) {
    return {
      allowed: true,
      reason: null,
    };
  }

  if (
    !PRINTABLE_ASCII_PATTERN.test(
      name
    )
  ) {
    return {
      allowed: false,
      reason: "non_ascii_name",
    };
  }

  if (
    !PRINTABLE_ASCII_PATTERN.test(
      symbol
    )
  ) {
    return {
      allowed: false,
      reason: "non_ascii_symbol",
    };
  }

  return {
    allowed: true,
    reason: null,
  };
}
