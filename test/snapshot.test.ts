import type { PublicClient } from 'viem';
import { describe, expect, it, vi } from 'vitest';
import { LavSdkError } from '../src/internal/errors.js';
import { isLagError, readBlock, resolveBlock, resolveSnapshot } from '../src/internal/snapshot.js';

/// A client that answers only the two calls this module makes. Everything else would be a lie about what the code
/// touches, so the mock stays this small on purpose.
function fakeClient(options: {
  head?: bigint;
  onBlock?: (blockNumber: bigint) => Promise<unknown>;
}) {
  const head = options.head ?? 100n;
  const getBlock = vi.fn(async (args: { blockNumber: bigint }) =>
    options.onBlock ? options.onBlock(args.blockNumber) : { number: args.blockNumber, timestamp: 1_700_000_000n },
  );
  const getBlockNumber = vi.fn(async () => head);
  return {
    client: { getBlock, getBlockNumber } as unknown as PublicClient,
    getBlock,
    getBlockNumber,
  };
}

const lag = () => new Error('block not found');

describe('isLagError', () => {
  it('recognises the wording a lagging backend uses', () => {
    expect(isLagError(lag())).toBe(true);
    expect(isLagError(new Error('header not found'))).toBe(true);
    expect(isLagError(new Error('missing trie node'))).toBe(true);
    expect(isLagError(new Error('unauthorized'))).toBe(false);
    expect(isLagError('block not found')).toBe(false);
  });
});

describe('resolveBlock', () => {
  it('steps back one block when the reported head lags', async () => {
    const { client } = fakeClient({
      head: 100n,
      onBlock: async (blockNumber) => {
        if (blockNumber === 100n) throw lag();
        return { number: blockNumber, timestamp: 1n };
      },
    });
    await expect(resolveBlock(client)).resolves.toBe(99n);
  });

  it('steps back two blocks when the first step still lags', async () => {
    const { client } = fakeClient({
      head: 100n,
      onBlock: async (blockNumber) => {
        if (blockNumber > 98n) throw lag();
        return { number: blockNumber, timestamp: 1n };
      },
    });
    await expect(resolveBlock(client)).resolves.toBe(98n);
  });

  it('gives up with RPC_LAG after three attempts', async () => {
    const { client, getBlock } = fakeClient({ head: 100n, onBlock: async () => Promise.reject(lag()) });
    await expect(resolveBlock(client)).rejects.toMatchObject({ code: 'RPC_LAG' });
    expect(getBlock).toHaveBeenCalledTimes(3);
  });

  it('rethrows a non lag error immediately', async () => {
    const { client, getBlock } = fakeClient({
      head: 100n,
      onBlock: async () => Promise.reject(new Error('unauthorized')),
    });
    await expect(resolveBlock(client)).rejects.toThrow(/unauthorized/);
    expect(getBlock).toHaveBeenCalledTimes(1);
  });
});

describe('resolveSnapshot', () => {
  it('returns the header it verified, so the caller does not ask twice', async () => {
    const { client, getBlock } = fakeClient({ head: 100n });
    const snapshot = await resolveSnapshot<{ timestamp: bigint }>(client);
    expect(snapshot.blockNumber).toBe(100n);
    expect(snapshot.block.timestamp).toBe(1_700_000_000n);
    expect(getBlock).toHaveBeenCalledTimes(1);
  });

  it('reports the height it actually used, not the reported head', async () => {
    const { client } = fakeClient({
      head: 100n,
      onBlock: async (blockNumber) => {
        if (blockNumber === 100n) throw lag();
        return { number: blockNumber, timestamp: 42n };
      },
    });
    const snapshot = await resolveSnapshot<{ timestamp: bigint }>(client);
    expect(snapshot.blockNumber).toBe(99n);
    expect(snapshot.block.timestamp).toBe(42n);
  });

  it('trusts an explicit block number and reads its header', async () => {
    const { client, getBlockNumber } = fakeClient({ head: 100n });
    const snapshot = await resolveSnapshot<{ timestamp: bigint }>(client, 55n);
    expect(snapshot.blockNumber).toBe(55n);
    expect(getBlockNumber).not.toHaveBeenCalled();
  });

  it('raises RPC_LAG rather than returning an unverified height', async () => {
    const { client } = fakeClient({ head: 100n, onBlock: async () => Promise.reject(lag()) });
    await expect(resolveSnapshot(client)).rejects.toBeInstanceOf(LavSdkError);
  });
});

describe('readBlock', () => {
  it('retries the same height once', async () => {
    let calls = 0;
    const { client, getBlock } = fakeClient({
      onBlock: async (blockNumber) => {
        calls += 1;
        if (calls === 1) throw lag();
        return { number: blockNumber, timestamp: 7n };
      },
    });
    const block = await readBlock(client, 10n);
    expect(block.timestamp).toBe(7n);
    expect(getBlock).toHaveBeenCalledTimes(2);
  });

  it('raises the lag error after the second attempt', async () => {
    const { client } = fakeClient({ onBlock: async () => Promise.reject(lag()) });
    await expect(readBlock(client, 10n)).rejects.toThrow(/block not found/);
  });
});
