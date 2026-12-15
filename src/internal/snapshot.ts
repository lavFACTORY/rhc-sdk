import { BaseError, type PublicClient } from 'viem';
import { LavSdkError } from './errors.js';

/// Wording different nodes use when they have not caught up with their own reported head.
const LAG = /block not found|header not found|unknown block|cannot find block|missing trie node|not synced/i;

export function isLagError(error: unknown): boolean {
  if (error instanceof BaseError) {
    return LAG.test(error.shortMessage + ' ' + (error.details ?? ''));
  }
  if (error instanceof Error) return LAG.test(error.message);
  return false;
}

export type Snapshot<Block> = { blockNumber: bigint; block: Block };

/**
 * Resolves the block once per SDK call, so every read inside that call sees the same state, and returns the header
 * it verified together with the number.
 *
 * A public load balancer can report a head that one of its backends has not applied yet, and then the very next
 * eth_call with that number fails with "block not found". That is a race of a few hundred milliseconds. This asks
 * for the block before handing the number out, steps back one block while the answer lags, and gives up with
 * RPC_LAG after three attempts.
 *
 * Returning the header rather than the bare number matters twice: the caller does not ask for the same header a
 * second time, which removes one round trip and with it one more chance to land on a lagging backend, and the
 * timestamp the SDK reports belongs to exactly the block its figures were read at.
 *
 * This narrows the race, it does not remove it: a call may still land on a backend that is far behind. Measured on
 * https://mainnet.base.org, one run in twenty of a six read smoke still failed. An integration that must not see it
 * should use a single-node endpoint, or pass `blockNumber` explicitly and own the choice of height.
 */
export async function resolveSnapshot<Block = Record<string, unknown>>(
  client: PublicClient,
  blockNumber?: bigint,
): Promise<Snapshot<Block>> {
  if (blockNumber !== undefined) {
    return { blockNumber, block: (await readBlock(client, blockNumber)) as Block };
  }

  let at = await client.getBlockNumber({ cacheTime: 0 });
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const block = await client.getBlock({ blockNumber: at });
      return { blockNumber: at, block: block as Block };
    } catch (error) {
      if (!isLagError(error)) throw error;
      lastError = error;
      if (at === 0n) break;
      at -= 1n;
    }
  }

  throw new LavSdkError(
    'RPC_LAG',
    'The endpoint cannot serve the head it reports, after three attempts down from that height: ' +
      (lastError instanceof Error ? lastError.message : String(lastError)),
  );
}

/// The number alone, for the calls that need nothing else.
export async function resolveBlock(client: PublicClient, blockNumber?: bigint): Promise<bigint> {
  const snapshot = await resolveSnapshot(client, blockNumber);
  return snapshot.blockNumber;
}

/**
 * Reads one block header, retrying the same height twice on a lag answer.
 *
 * Used for an explicitly requested height, which was not verified by resolveSnapshot, and exported because a caller
 * that pins its own block wants the same protection.
 */
export async function readBlock(
  client: PublicClient,
  blockNumber: bigint,
): Promise<Awaited<ReturnType<PublicClient['getBlock']>>> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await client.getBlock({ blockNumber });
    } catch (error) {
      if (!isLagError(error)) throw error;
      lastError = error;
    }
  }
  throw lastError;
}
