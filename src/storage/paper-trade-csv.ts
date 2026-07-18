import {
  mkdir,
  readFile,
  writeFile,
} from "node:fs/promises";

import {
  dirname,
} from "node:path";

import {
  degenStrategy,
} from "../strategies/degen.js";

import type {
  PaperPosition,
  SupportedChain,
} from "../types.js";

const SUPPORTED_CHAINS: readonly SupportedChain[] = [
  "bsc",
  "solana",
];

function getTradesFile(
  chain: SupportedChain
): string {
  return `data/paper-trades/${chain}.csv`;
}

const HEADERS = [
  "id",
  "opportunity_id",
  "strategy",
  "status",

  "token_name",
  "token_symbol",
  "token_address",

  "pair_address",
  "base_symbol",
  "base_token_address",

  "entry_block",
  "entry_timestamp",
  "entry_iso",

  "entry_price_usd",
  "entry_fdv_usd",
  "entry_liquidity_usd",

  "invested_usd",
  "token_amount",
  "remaining_token_amount",

  "recovered_capital_usd",
  "capital_recovered",
  "capital_recovery_executed",
  "capital_recovery_in_progress",
  "capital_recovered_at",
  "capital_recovered_iso",
  "capital_recovered_block",
  "capital_recovery_price_usd",
  "capital_recovery_token_amount_sold",
  "capital_recovery_net_proceeds_usd",

  "initial_stop_price_usd",
  "take_profit_price_usd",

  "current_price_usd",
  "current_multiple",
  "current_roi_percent",
  "current_pnl_usd",

  "highest_price_usd",
  "highest_multiple",
  "highest_roi_percent",
  "lowest_price_usd",

  "peak_fdv_usd",
  "current_fdv_usd",
  "current_liquidity_usd",

  "exit_block",
  "exit_timestamp",
  "exit_iso",
  "exit_price_usd",
  "exit_reason",

  "realized_pnl_usd",
  "realized_roi_percent",

  "hold_time_ms",

  "updated_at",
  "updated_iso",
] as const;

type CsvHeader =
  (typeof HEADERS)[number];

type CsvRow =
  Record<CsvHeader, string>;

const writeQueues =
  new Map<
    SupportedChain,
    Promise<void>
  >();

function createEmptyRow(): CsvRow {
  return Object.fromEntries(
    HEADERS.map(
      (header) => [
        header,
        "",
      ]
    )
  ) as CsvRow;
}

function csvEscape(
  value: unknown
): string {
  const text =
    value === null ||
    value === undefined
      ? ""
      : String(value);

  if (
    text.includes(",") ||
    text.includes('"') ||
    text.includes("\n") ||
    text.includes("\r")
  ) {
    return `"${text.replace(
      /"/g,
      '""'
    )}"`;
  }

  return text;
}

function parseCsvLine(
  line: string
): string[] {
  const values: string[] = [];

  let current = "";
  let quoted = false;

  for (
    let index = 0;
    index < line.length;
    index++
  ) {
    const character =
      line[index];

    if (character === '"') {
      if (
        quoted &&
        line[index + 1] === '"'
      ) {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }

      continue;
    }

    if (
      character === "," &&
      !quoted
    ) {
      values.push(current);
      current = "";
      continue;
    }

    current += character;
  }

  values.push(current);

  return values;
}

async function loadRows(
  chain: SupportedChain
): Promise<Map<string, CsvRow>> {
  const rows =
    new Map<string, CsvRow>();

  try {
    const content =
      await readFile(
        getTradesFile(chain),
        "utf8"
      );

    const lines =
      content
        .split(/\r?\n/)
        .filter(
          (line) =>
            line.trim().length > 0
        );

    if (lines.length <= 1) {
      return rows;
    }

    const fileHeaders =
      parseCsvLine(
        lines[0]
      );

    for (
      const line of
      lines.slice(1)
    ) {
      const values =
        parseCsvLine(line);

      const row =
        createEmptyRow();

      for (
        let index = 0;
        index <
        fileHeaders.length;
        index++
      ) {
        const header =
          fileHeaders[
            index
          ] as CsvHeader;

        if (
          HEADERS.includes(
            header
          )
        ) {
          row[header] =
            values[index] ??
            "";
        }
      }

      if (row.id) {
        rows.set(
          row.id,
          row
        );
      }
    }
  } catch (error) {
    const code =
      (
        error as
          NodeJS.ErrnoException
      ).code;

    if (code !== "ENOENT") {
      throw error;
    }
  }

  return rows;
}

function parseNumber(
  value: string,
  fallback = 0
): number {
  if (value.trim() === "") {
    return fallback;
  }

  const parsed =
    Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : fallback;
}

function parseOptionalNumber(
  value: string
): number | undefined {
  if (value.trim() === "") {
    return undefined;
  }

  const parsed =
    Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : undefined;
}

function parseBoolean(
  value: string,
  fallback = false
): boolean {
  if (
    value.toLowerCase() ===
    "true"
  ) {
    return true;
  }

  if (
    value.toLowerCase() ===
    "false"
  ) {
    return false;
  }

  return fallback;
}

function parseBigIntValue(
  value: string,
  fallback = 0n
): bigint {
  try {
    return value.trim() === ""
      ? fallback
      : BigInt(value);
  } catch {
    return fallback;
  }
}

function parseOptionalBigInt(
  value: string
): bigint | undefined {
  try {
    return value.trim() === ""
      ? undefined
      : BigInt(value);
  } catch {
    return undefined;
  }
}

function optionalNumber(
  value:
    | number
    | null
    | undefined
): string {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value)
  ) {
    return "";
  }

  return String(value);
}

function optionalTimestamp(
  value:
    | number
    | undefined
): string {
  return value === undefined
    ? ""
    : String(value);
}

function optionalIso(
  value:
    | number
    | undefined
): string {
  return value === undefined
    ? ""
    : new Date(
        value
      ).toISOString();
}

function positionToRow(
  position: PaperPosition
): CsvRow {
  const updatedAt =
    Date.now();

  const highestMultiple =
    position.entryPriceUsd <= 0
      ? 0
      : position.highestPriceUsd /
        position.entryPriceUsd;

  const highestRoiPercent =
    (
      highestMultiple -
      1
    ) * 100;

  const holdTimeMs =
    (
      position.exitTimestamp ??
      updatedAt
    ) -
    position.entryTimestamp;

  return {
    id:
      position.id,

    opportunity_id:
      position.opportunityId,

    strategy:
      position.strategyName,

    status:
      position.status.toUpperCase(),

    token_name:
      position.tokenName,

    token_symbol:
      position.tokenSymbol,

    token_address:
      position.tokenAddress,

    pair_address:
      position.pairAddress,

    base_symbol:
      position.baseSymbol,

    base_token_address:
      position.baseTokenAddress,

    entry_block:
      position.entryBlock.toString(),

    entry_timestamp:
      String(
        position.entryTimestamp
      ),

    entry_iso:
      new Date(
        position.entryTimestamp
      ).toISOString(),

    entry_price_usd:
      String(
        position.entryPriceUsd
      ),

    entry_fdv_usd:
      optionalNumber(
        position.entryEstimatedFdvUsd
      ),

    entry_liquidity_usd:
      optionalNumber(
        position.entryLiquidityUsd
      ),

    invested_usd:
      String(
        position.investedUsd
      ),

    token_amount:
      String(
        position.tokenAmount
      ),

    remaining_token_amount:
      String(
        position.remainingTokenAmount
      ),

    recovered_capital_usd:
      String(
        position.recoveredCapitalUsd
      ),

    capital_recovered:
      position.capitalRecovered
        ? "true"
        : "false",

    capital_recovery_executed:
      position.capitalRecoveryExecuted
        ? "true"
        : "false",

    capital_recovery_in_progress:
      position.capitalRecoveryInProgress
        ? "true"
        : "false",

    capital_recovered_at:
      optionalTimestamp(
        position.capitalRecoveredAt
      ),

    capital_recovered_iso:
      optionalIso(
        position.capitalRecoveredAt
      ),

    capital_recovered_block:
      position.capitalRecoveredBlock
        ?.toString() ??
      "",

    capital_recovery_price_usd:
      optionalNumber(
        position.capitalRecoveryPriceUsd
      ),

    capital_recovery_token_amount_sold:
      optionalNumber(
        position.capitalRecoveryTokenAmountSold
      ),

    capital_recovery_net_proceeds_usd:
      optionalNumber(
        position.capitalRecoveryNetProceedsUsd
      ),

    initial_stop_price_usd:
      String(
        position.initialStopPriceUsd
      ),

    take_profit_price_usd:
      String(
        position.takeProfitPriceUsd
      ),

    current_price_usd:
      String(
        position.currentPriceUsd
      ),

    current_multiple:
      String(
        position.currentMultiple
      ),

    current_roi_percent:
      String(
        position.pnlPercent
      ),

    current_pnl_usd:
      String(
        position.pnlUsd
      ),

    highest_price_usd:
      String(
        position.highestPriceUsd
      ),

    highest_multiple:
      String(
        highestMultiple
      ),

    highest_roi_percent:
      String(
        highestRoiPercent
      ),

    lowest_price_usd:
      String(
        position.lowestPriceUsd
      ),

    peak_fdv_usd:
      optionalNumber(
        position.peakEstimatedFdvUsd
      ),

    current_fdv_usd:
      optionalNumber(
        position.currentEstimatedFdvUsd
      ),

    current_liquidity_usd:
      optionalNumber(
        position.currentLiquidityUsd
      ),

    exit_block:
      position.exitBlock
        ?.toString() ??
      "",

    exit_timestamp:
      optionalTimestamp(
        position.exitTimestamp
      ),

    exit_iso:
      optionalIso(
        position.exitTimestamp
      ),

    exit_price_usd:
      optionalNumber(
        position.exitPriceUsd
      ),

    exit_reason:
      position.exitReason ??
      "",

    realized_pnl_usd:
      optionalNumber(
        position.realizedPnlUsd
      ),

    realized_roi_percent:
      optionalNumber(
        position.realizedPnlPercent
      ),

    hold_time_ms:
      String(
        holdTimeMs
      ),

    updated_at:
      String(
        updatedAt
      ),

    updated_iso:
      new Date(
        updatedAt
      ).toISOString(),
  };
}

function rowToOpenPosition(
  row: CsvRow,
  chain: SupportedChain
): PaperPosition | null {
  if (
    row.status.toUpperCase() !==
    "OPEN"
  ) {
    return null;
  }

  const entryPriceUsd =
    parseNumber(
      row.entry_price_usd
    );

  const tokenAmount =
    parseNumber(
      row.token_amount
    );

  if (
    !row.id ||
    !row.token_address ||
    !row.pair_address ||
    entryPriceUsd <= 0 ||
    tokenAmount <= 0
  ) {
    console.warn(
      `Skipped invalid persisted position: ${row.id || "unknown"}`
    );

    return null;
  }

  const recoveredCapitalUsd =
    parseNumber(
      row.recovered_capital_usd
    );

  const recoveryAmountSold =
    parseOptionalNumber(
      row.capital_recovery_token_amount_sold
    );

  const legacyRecoveryDetected =
    parseBoolean(
      row.capital_recovered
    ) ||
    recoveredCapitalUsd > 0 ||
    (
      recoveryAmountSold !== undefined &&
      recoveryAmountSold > 0
    );

  /*
   * On restart, never restore "in progress". No transaction is
   * pending in paper mode, and leaving it true would freeze recovery.
   */
  const capitalRecoveryExecuted =
    parseBoolean(
      row.capital_recovery_executed,
      legacyRecoveryDetected
    );

  const remainingTokenAmount =
    row.remaining_token_amount.trim() ===
    ""
      ? tokenAmount
      : parseNumber(
          row.remaining_token_amount,
          tokenAmount
        );

  const currentPriceUsd =
    parseNumber(
      row.current_price_usd,
      entryPriceUsd
    );

  const initialStopPriceUsd =
    parseNumber(
      row.initial_stop_price_usd,
      entryPriceUsd *
      (
        1 -
        degenStrategy.initialStopLossPercent /
          100
      )
    );

  const takeProfitPriceUsd =
    parseNumber(
      row.take_profit_price_usd,
      entryPriceUsd *
        degenStrategy.takeProfitMultiple
    );

  const position: PaperPosition = {
    chain,

    id:
      row.id,

    opportunityId:
      row.opportunity_id,

    strategyName:
      row.strategy ||
      degenStrategy.name,

    tokenAddress:
      row.token_address as
        PaperPosition["tokenAddress"],

    tokenName:
      row.token_name,

    tokenSymbol:
      row.token_symbol,

    pairAddress:
      row.pair_address as
        PaperPosition["pairAddress"],

    baseTokenAddress:
      row.base_token_address as
        PaperPosition["baseTokenAddress"],

    baseSymbol:
      row.base_symbol as
        PaperPosition["baseSymbol"],

    entryBlock:
      parseBigIntValue(
        row.entry_block
      ),

    entryTimestamp:
      parseNumber(
        row.entry_timestamp,
        Date.now()
      ),

    entryPriceUsd,

    entryEstimatedFdvUsd:
      parseOptionalNumber(
        row.entry_fdv_usd
      ) ?? null,

    entryLiquidityUsd:
      parseOptionalNumber(
        row.entry_liquidity_usd
      ) ?? null,

    investedUsd:
      parseNumber(
        row.invested_usd
      ),

    tokenAmount,

    remainingTokenAmount,

    recoveredCapitalUsd,

    capitalRecovered:
      parseBoolean(
        row.capital_recovered,
        recoveredCapitalUsd >=
          parseNumber(
            row.invested_usd
          )
      ),

    capitalRecoveryExecuted,

    capitalRecoveryInProgress:
      false,

    capitalRecoveredAt:
      parseOptionalNumber(
        row.capital_recovered_at
      ),

    capitalRecoveredBlock:
      parseOptionalBigInt(
        row.capital_recovered_block
      ),

    capitalRecoveryPriceUsd:
      parseOptionalNumber(
        row.capital_recovery_price_usd
      ),

    capitalRecoveryTokenAmountSold:
      recoveryAmountSold,

    capitalRecoveryNetProceedsUsd:
      parseOptionalNumber(
        row.capital_recovery_net_proceeds_usd
      ),

    initialStopPriceUsd,

    stopPriceUsd:
      initialStopPriceUsd,

    breakEvenTriggerPriceUsd:
      entryPriceUsd *
      degenStrategy.capitalRecoveryTriggerMultiple,

    breakEvenActivated:
      capitalRecoveryExecuted,

    takeProfitPriceUsd,

    currentPriceUsd,

    currentEstimatedFdvUsd:
      parseOptionalNumber(
        row.current_fdv_usd
      ) ?? null,

    currentLiquidityUsd:
      parseOptionalNumber(
        row.current_liquidity_usd
      ) ?? null,

    highestPriceUsd:
      parseNumber(
        row.highest_price_usd,
        Math.max(
          entryPriceUsd,
          currentPriceUsd
        )
      ),

    peakEstimatedFdvUsd:
      parseOptionalNumber(
        row.peak_fdv_usd
      ) ?? null,

    lowestPriceUsd:
      parseNumber(
        row.lowest_price_usd,
        Math.min(
          entryPriceUsd,
          currentPriceUsd
        )
      ),

    currentMultiple:
      parseNumber(
        row.current_multiple,
        currentPriceUsd /
          entryPriceUsd
      ),

    pnlUsd:
      parseNumber(
        row.current_pnl_usd
      ),

    pnlPercent:
      parseNumber(
        row.current_roi_percent
      ),

    status:
      "open",
  };

  return position;
}

async function writePosition(
  position: PaperPosition
): Promise<void> {
  const tradesFile =
    getTradesFile(
      position.chain
    );

  await mkdir(
    dirname(
      tradesFile
    ),
    {
      recursive: true,
    }
  );

  const rows =
    await loadRows(
      position.chain
    );

  rows.set(
    position.id,
    positionToRow(
      position
    )
  );

  const lines: string[] = [
    HEADERS
      .map(csvEscape)
      .join(","),
  ];

  for (
    const row of
    rows.values()
  ) {
    lines.push(
      HEADERS
        .map(
          (header) =>
            csvEscape(
              row[header] ??
              ""
            )
        )
        .join(",")
    );
  }

  await writeFile(
    tradesFile,
    `${lines.join(
      "\n"
    )}\n`,
    "utf8"
  );
}

/*
 * All writes are serialized so multiple live pair watchers
 * cannot overwrite each other's CSV updates.
 */
export function savePaperTrade(
  position: PaperPosition
): Promise<void> {
  const currentQueue =
    writeQueues.get(
      position.chain
    ) ??
    Promise.resolve();

  const nextQueue =
    currentQueue
      .catch(() => {
        /*
         * Keep this chain's queue usable if an earlier write failed.
         */
      })
      .then(() =>
        writePosition(
          position
        )
      );

  writeQueues.set(
    position.chain,
    nextQueue
  );

  return nextQueue;
}

async function loadOpenPaperTradesForChain(
  chain: SupportedChain
): Promise<PaperPosition[]> {
  const rows =
    await loadRows(
      chain
    );

  const positions:
    PaperPosition[] = [];

  for (
    const row of
    rows.values()
  ) {
    const position =
      rowToOpenPosition(
        row,
        chain
      );

    if (position) {
      positions.push(
        position
      );
    }
  }

  return positions;
}

export async function loadOpenPaperTrades(
  chain?: SupportedChain
): Promise<PaperPosition[]> {
  if (chain) {
    return loadOpenPaperTradesForChain(
      chain
    );
  }

  const positionsByChain =
    await Promise.all(
      SUPPORTED_CHAINS.map(
        loadOpenPaperTradesForChain
      )
    );

  return positionsByChain.flat();
}
