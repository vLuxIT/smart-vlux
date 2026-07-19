import type { Address } from "../../types.js";
import { pinkLockAdapter } from "./adapters/pinklock-adapter.js";

async function testLiquidityLock(): Promise<void> {
  // PancakeSwap V2 pair address = LP token address.
  const pairAddress =
    "0x63c641009b55cf4efdc8fece63a1e75471b3e6fe" as Address;

  console.log("");
  console.log("Testing liquidity lock");
  console.log(`Pair/LP: ${pairAddress}`);
  console.log("");

  const report = await pinkLockAdapter.verifyLock(pairAddress);

  console.log("Raw lock report:");
  console.dir(report, {
    depth: null,
  });

  console.log("");
  console.log("Liquidity Lock");
  console.log("");

  console.log("Status:");
  console.log(
    report.verified
      ? "✓ VERIFIED"
      : "✗ UNKNOWN"
  );

  console.log("");

  console.log("Locker:");
  console.log(report.locker);

  console.log("");

  if (report.unlockTime !== null) {
    console.log("Unlock:");
    console.log(
      new Date(
        report.unlockTime * 1_000
      ).toISOString()
    );

    console.log("");
  }

  console.log("Decision:");
  console.log(report.decision);

  console.log("");

  console.log("Reason:");
  console.log(report.reason);

  if (report.locks.length > 0) {
    console.log("");
    console.log("Lock records:");

    for (const lock of report.locks) {
      console.log({
        lockId:
          lock.lockId.toString(),

        token:
          lock.token,

        owner:
          lock.owner,

        amount:
          lock.amount.toString(),

        unlockedAmount:
          lock.unlockedAmount.toString(),

        remainingAmount:
          lock.remainingAmount.toString(),

        lockDate:
          new Date(
            Number(lock.lockDate) * 1_000
          ).toISOString(),

        unlockTime:
          new Date(
            Number(lock.unlockTime) * 1_000
          ).toISOString(),

        description:
          lock.description,
      });
    }
  }
}

testLiquidityLock().catch((error: unknown) => {
  console.error(
    "Liquidity-lock test failed:",
    error instanceof Error
      ? error.message
      : error
  );

  process.exitCode = 1;
});