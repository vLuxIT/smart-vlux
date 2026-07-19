import { Connection, PublicKey } from "@solana/web3.js";
import { decodeLaunchLabPoolAccount } from "./decoder.js";
import type {
  FetchLaunchLabStateOptions,
  LaunchLabPoolState,
} from "./types.js";

export async function fetchLaunchLabState(
  connection: Connection,
  poolAddress: PublicKey | string,
  options: FetchLaunchLabStateOptions = {}
): Promise<LaunchLabPoolState> {
  const address =
    typeof poolAddress === "string"
      ? new PublicKey(poolAddress)
      : poolAddress;

  const response = await connection.getAccountInfoAndContext(
    address,
    options.commitment ?? "confirmed"
  );

  const account = response.value;

  if (!account) {
    throw new Error(
      `LaunchLab pool account was not found: ${address.toBase58()}`
    );
  }

  if (
    options.expectedProgramId &&
    !account.owner.equals(options.expectedProgramId)
  ) {
    throw new Error(
      `Unexpected LaunchLab account owner. Expected ${options.expectedProgramId.toBase58()}, received ${account.owner.toBase58()}.`
    );
  }

  return decodeLaunchLabPoolAccount(Buffer.from(account.data), {
    address,
    owner: account.owner,
    lamports: account.lamports,
    slot: response.context.slot,
  });
}

export async function tryFetchLaunchLabState(
  connection: Connection,
  poolAddress: PublicKey | string,
  options: FetchLaunchLabStateOptions = {}
): Promise<LaunchLabPoolState | null> {
  try {
    return await fetchLaunchLabState(connection, poolAddress, options);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`LaunchLab state read failed: ${reason}`);
    return null;
  }
}
