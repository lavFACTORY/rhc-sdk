import type { Address, PublicClient } from 'viem';
import { describe, expect, it, vi } from 'vitest';
import { getVaultsWithAdapters } from '../src/adapters/discovery.js';

const FACTORY = '0x1111111111111111111111111111111111111111' as Address;
const PNS = '0x2222222222222222222222222222222222222222' as Address;
const VAULT = '0x3333333333333333333333333333333333333333' as Address;
const TOKEN = '0x4444444444444444444444444444444444444444' as Address;
const ADAPTER = '0x5555555555555555555555555555555555555555' as Address;
const ZERO = '0x0000000000000000000000000000000000000000' as Address;

type Answers = {
  vaults: Address[];
  tokens: Record<string, Address>;
  launches: Record<string, { creatorFeeRecipient: Address; exists: boolean }>;
  adapters: Record<string, { bound: boolean; vault: Address }>;
};

/// A client that answers the six calls the walk makes, dispatched on address and function name. Anything it does
/// not know about rejects, so a change in the walk that adds a call surfaces as a failure rather than a silent zero.
function fakeClient(answers: Answers) {
  const client = {
    getBlockNumber: vi.fn(async () => 100n),
    getBlock: vi.fn(async () => ({ number: 100n, timestamp: 1_700_000_000n })),
    readContract: vi.fn(async (call: { address: Address; functionName: string; args?: readonly unknown[] }) => {
      const target = call.address.toLowerCase();
      switch (call.functionName) {
        case 'totalVaults':
          return BigInt(answers.vaults.length);
        case 'allVaults':
          return answers.vaults[Number(call.args?.[0] ?? 0)];
        case 'stakingToken':
          return answers.tokens[target];
        case 'getLaunchedToken': {
          const token = String(call.args?.[0] ?? '').toLowerCase();
          const launch = answers.launches[token];
          if (launch === undefined) throw new Error('not launched');
          return { ...launch, token };
        }
        case 'bound':
          return answers.adapters[target]?.bound;
        case 'vault':
          return answers.adapters[target]?.vault;
        default:
          throw new Error('unexpected call ' + call.functionName);
      }
    }),
  };
  return { client: client as unknown as PublicClient, calls: client.readContract };
}

describe('getVaultsWithAdapters', () => {
  it('walks factory to token to launch to adapter and back to the vault', async () => {
    const { client } = fakeClient({
      vaults: [VAULT],
      tokens: { [VAULT.toLowerCase()]: TOKEN },
      launches: { [TOKEN.toLowerCase()]: { creatorFeeRecipient: ADAPTER, exists: true } },
      adapters: { [ADAPTER.toLowerCase()]: { bound: true, vault: VAULT } },
    });

    const result = await getVaultsWithAdapters(client, { factory: FACTORY, pnsFactory: PNS });

    expect(result.blockNumber).toBe(100n);
    expect(result.rows).toHaveLength(1);
    expect(result.matched).toBe(1);
    expect(result.withoutAdapter).toEqual([]);

    const row = result.rows[0];
    expect(row?.vault).toBe(VAULT);
    expect(row?.stakingToken).toBe(TOKEN);
    expect(row?.creatorFeeRecipient).toBe(ADAPTER);
    expect(row?.adapter).toBe(ADAPTER);
    expect(row?.launchExists).toBe(true);
    expect(row?.bound).toBe(true);
    expect(row?.adapterVault).toBe(VAULT);
    expect(row?.matches).toBe(true);
  });

  it('reports a vault whose token was never launched, without failing the walk', async () => {
    const { client } = fakeClient({
      vaults: [VAULT],
      tokens: { [VAULT.toLowerCase()]: TOKEN },
      launches: {},
      adapters: {},
    });

    const result = await getVaultsWithAdapters(client, { factory: FACTORY, pnsFactory: PNS });

    expect(result.rows[0]?.adapter).toBeNull();
    expect(result.rows[0]?.launchExists).toBe(false);
    expect(result.rows[0]?.matches).toBeNull();
    expect(result.matched).toBe(0);
    expect(result.withoutAdapter).toEqual([VAULT]);
  });

  it('exposes a mismatch instead of hiding it', async () => {
    const otherVault = '0x6666666666666666666666666666666666666666' as Address;
    const { client } = fakeClient({
      vaults: [VAULT],
      tokens: { [VAULT.toLowerCase()]: TOKEN },
      launches: { [TOKEN.toLowerCase()]: { creatorFeeRecipient: ADAPTER, exists: true } },
      adapters: { [ADAPTER.toLowerCase()]: { bound: true, vault: otherVault } },
    });

    const result = await getVaultsWithAdapters(client, { factory: FACTORY, pnsFactory: PNS });

    expect(result.rows[0]?.adapter).toBe(ADAPTER);
    expect(result.rows[0]?.matches).toBe(false);
    expect(result.matched).toBe(0);
    expect(result.withoutAdapter).toEqual([]);
  });

  it('reads one launch per token and one adapter per adapter, not one per vault', async () => {
    const vaultB = '0x7777777777777777777777777777777777777777' as Address;
    const { client, calls } = fakeClient({
      vaults: [VAULT, vaultB],
      tokens: { [VAULT.toLowerCase()]: TOKEN, [vaultB.toLowerCase()]: TOKEN },
      launches: { [TOKEN.toLowerCase()]: { creatorFeeRecipient: ADAPTER, exists: true } },
      adapters: { [ADAPTER.toLowerCase()]: { bound: true, vault: VAULT } },
    });

    const result = await getVaultsWithAdapters(client, { factory: FACTORY, pnsFactory: PNS });
    const names = calls.mock.calls.map((call) => (call[0] as { functionName: string }).functionName);

    expect(result.rows).toHaveLength(2);
    expect(names.filter((name) => name === 'getLaunchedToken')).toHaveLength(1);
    expect(names.filter((name) => name === 'vault')).toHaveLength(1);
    expect(result.rows[1]?.matches).toBe(false);
  });

  it('treats a launch that names the zero address as no adapter', async () => {
    const { client } = fakeClient({
      vaults: [VAULT],
      tokens: { [VAULT.toLowerCase()]: TOKEN },
      launches: { [TOKEN.toLowerCase()]: { creatorFeeRecipient: ZERO, exists: true } },
      adapters: {},
    });

    const result = await getVaultsWithAdapters(client, { factory: FACTORY, pnsFactory: PNS });

    expect(result.rows[0]?.launchExists).toBe(true);
    expect(result.rows[0]?.adapter).toBeNull();
    expect(result.withoutAdapter).toEqual([VAULT]);
  });
});
