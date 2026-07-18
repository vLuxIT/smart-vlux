import {
  mkdir,
  readFile,
  writeFile,
} from "node:fs/promises";

import {
  dirname,
} from "node:path";

import type {
  DailyRiskLimits,
} from "../../config/daily-risk-limits.js";

import type {
  PaperPosition,
} from "../../types.js";

import type {
  DailyRiskDecision,
  DailyRiskPauseReason,
  DailyRiskState,
} from "./types.js";

const STATE_FILE =
  "data/daily-risk-state.json";

let writeQueue:
  Promise<void> =
  Promise.resolve();

function utcDateKey(
  timestamp = Date.now()
): string {
  return new Date(
    timestamp
  )
    .toISOString()
    .slice(0, 10);
}

function createEmptyState(
  timestamp = Date.now()
): DailyRiskState {
  return {
    dateUtc:
      utcDateKey(timestamp),

    realizedPnlUsd:
      0,

    wins:
      0,

    losses:
      0,

    consecutiveLosses:
      0,

    failedTransactions:
      0,

    liquidityCollapses:
      0,

    paused:
      false,

    pauseReason:
      null,

    openPositions:
      [],

    processedClosedPositionIds:
      [],

    updatedAt:
      timestamp,
  };
}

async function loadState():
  Promise<DailyRiskState> {
  try {
    const raw =
      await readFile(
        STATE_FILE,
        "utf8"
      );

    const parsed =
      JSON.parse(
        raw
      ) as DailyRiskState;

    if (
      parsed.dateUtc !==
      utcDateKey()
    ) {
      /*
       * Daily performance counters reset at UTC midnight.
       * Open positions are restored separately from the trade CSV.
       */
      return createEmptyState();
    }

    return {
      ...createEmptyState(),

      ...parsed,

      openPositions:
        Array.isArray(
          parsed.openPositions
        )
          ? parsed.openPositions
          : [],

      processedClosedPositionIds:
        Array.isArray(
          parsed.processedClosedPositionIds
        )
          ? parsed.processedClosedPositionIds
          : [],
    };
  } catch (error) {
    const code =
      (
        error as
          NodeJS.ErrnoException
      ).code;

    if (
      code === "ENOENT"
    ) {
      return createEmptyState();
    }

    throw error;
  }
}

async function writeState(
  state: DailyRiskState
): Promise<void> {
  await mkdir(
    dirname(
      STATE_FILE
    ),
    {
      recursive: true,
    }
  );

  state.updatedAt =
    Date.now();

  await writeFile(
    STATE_FILE,
    `${JSON.stringify(
      state,
      null,
      2
    )}\n`,
    "utf8"
  );
}

export class DailyRiskManager {
  private state:
    DailyRiskState =
    createEmptyState();

  constructor(
    private readonly limits:
      DailyRiskLimits
  ) {}

  async initialize():
    Promise<void> {
    this.state =
      await loadState();

    await this.persist();

    this.printStatus();
  }

  getState():
    DailyRiskState {
    return structuredClone(
      this.state
    );
  }

  getOpenPositionCount():
    number {
    return this.state
      .openPositions
      .length;
  }

  getDeployedCapitalUsd():
    number {
    return this.state
      .openPositions
      .reduce(
        (
          total,
          position
        ) =>
          total +
          position.investedUsd,
        0
      );
  }

  canOpenPosition(
    investmentUsd: number
  ): DailyRiskDecision {
    this.applyAutomaticPauseRules();

    const openPositionCount =
      this.getOpenPositionCount();

    const deployedCapitalUsd =
      this.getDeployedCapitalUsd();

    if (this.state.paused) {
      return this.buildDecision(
        false,
        `Risk manager is paused: ${
          this.state.pauseReason ??
          "unknown"
        }.`
      );
    }

    if (
      openPositionCount >=
      this.limits
        .maxOpenPositions
    ) {
      return this.pauseAndReject(
        "open_position_limit",
        `Maximum open positions reached (${this.limits.maxOpenPositions}).`
      );
    }

    if (
      deployedCapitalUsd +
        investmentUsd >
      this.limits
        .maxCapitalDeployedUsd
    ) {
      return this.pauseAndReject(
        "capital_deployed_limit",
        `Opening this position would exceed the $${this.limits.maxCapitalDeployedUsd.toFixed(
          2
        )} deployed-capital limit.`
      );
    }

    return this.buildDecision(
      true,
      null
    );
  }

  async registerOpenPosition(
    position: Pick<
      PaperPosition,
      | "id"
      | "investedUsd"
      | "entryTimestamp"
    >
  ): Promise<void> {
    const exists =
      this.state
        .openPositions
        .some(
          (entry) =>
            entry.positionId ===
            position.id
        );

    if (exists) {
      return;
    }

    this.state
      .openPositions
      .push({
        positionId:
          position.id,

        investedUsd:
          position.investedUsd,

        openedAt:
          position.entryTimestamp,
      });

    await this.persist();
  }

  async registerClosedPosition(
    position: PaperPosition
  ): Promise<void> {
    if (
      this.state
        .processedClosedPositionIds
        .includes(
          position.id
        )
    ) {
      return;
    }

    this.state.openPositions =
      this.state
        .openPositions
        .filter(
          (entry) =>
            entry.positionId !==
            position.id
        );

    const realizedPnlUsd =
      Number.isFinite(
        position.realizedPnlUsd
      )
        ? (
            position.realizedPnlUsd ??
            0
          )
        : 0;

    this.state.realizedPnlUsd +=
      realizedPnlUsd;

    if (
      realizedPnlUsd > 0
    ) {
      this.state.wins += 1;
      this.state.consecutiveLosses =
        0;
    } else if (
      realizedPnlUsd < 0
    ) {
      this.state.losses += 1;
      this.state.consecutiveLosses +=
        1;
    }

    if (
      position.exitReason ===
      "liquidity_collapse"
    ) {
      this.state.liquidityCollapses +=
        1;
    }

    this.state
      .processedClosedPositionIds
      .push(
        position.id
      );

    this.applyAutomaticPauseRules();

    await this.persist();

    this.printStatus();
  }

  async recordFailedTransaction():
    Promise<void> {
    this.state.failedTransactions +=
      1;

    this.applyAutomaticPauseRules();

    await this.persist();
  }

  async manuallyPause():
    Promise<void> {
    this.pause(
      "manual_pause"
    );

    await this.persist();
  }

  async resume():
    Promise<void> {
    this.state.paused =
      false;

    this.state.pauseReason =
      null;

    await this.persist();
  }

  private pauseAndReject(
    reason:
      DailyRiskPauseReason,

    message:
      string
  ): DailyRiskDecision {
    this.pause(
      reason
    );

    void this.persist();

    return this.buildDecision(
      false,
      message
    );
  }

  private pause(
    reason:
      DailyRiskPauseReason
  ): void {
    this.state.paused =
      true;

    this.state.pauseReason =
      reason;
  }

  private applyAutomaticPauseRules():
    void {
    if (
      this.state.realizedPnlUsd <=
      -this.limits
        .maxDailyLossUsd
    ) {
      this.pause(
        "daily_loss_limit"
      );

      return;
    }

    if (
      this.state.consecutiveLosses >=
      this.limits
        .maxConsecutiveLosses
    ) {
      this.pause(
        "consecutive_loss_limit"
      );

      return;
    }

    if (
      this.state.failedTransactions >=
      this.limits
        .maxFailedTransactions
    ) {
      this.pause(
        "failed_transaction_limit"
      );

      return;
    }

    if (
      this.state.liquidityCollapses >=
      this.limits
        .maxLiquidityCollapses
    ) {
      this.pause(
        "liquidity_collapse_limit"
      );
    }
  }

  private buildDecision(
    allowed:
      boolean,

    reason:
      string | null
  ): DailyRiskDecision {
    return {
      allowed,
      reason,

      state:
        this.getState(),

      openPositionCount:
        this.getOpenPositionCount(),

      deployedCapitalUsd:
        this.getDeployedCapitalUsd(),
    };
  }

  private persist():
    Promise<void> {
    writeQueue =
      writeQueue
        .catch(
          () => {
            /*
             * Keep the queue usable after a failed write.
             */
          }
        )
        .then(
          () =>
            writeState(
              this.state
            )
        );

    return writeQueue;
  }

  private printStatus():
    void {
    console.log("");
    console.log(
      "DAILY RISK STATUS"
    );
    console.log(
      "-------------------------"
    );
    console.log(
      `Date UTC       : ${this.state.dateUtc}`
    );
    console.log(
      `Realized P&L   : $${this.state.realizedPnlUsd.toFixed(
        2
      )}`
    );
    console.log(
      `Wins / Losses : ${this.state.wins} / ${this.state.losses}`
    );
    console.log(
      `Loss streak   : ${this.state.consecutiveLosses}`
    );
    console.log(
      `Open positions: ${this.getOpenPositionCount()}`
    );
    console.log(
      `Capital used  : $${this.getDeployedCapitalUsd().toFixed(
        2
      )}`
    );
    console.log(
      `Tx failures   : ${this.state.failedTransactions}`
    );
    console.log(
      `Liq collapses : ${this.state.liquidityCollapses}`
    );
    console.log(
      `Status        : ${
        this.state.paused
          ? `PAUSED (${this.state.pauseReason})`
          : "ACTIVE"
      }`
    );
    console.log(
      "-------------------------"
    );
  }
}
