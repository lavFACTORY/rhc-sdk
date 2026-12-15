import type { Address, PublicClient } from 'viem';
import { adapterAbi } from '../abis/lavAdapterPns.js';
import { factoryAbi } from '../abis/lavFactory.js';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { pnsFactoryAbi } from '../abis/pnsFactory.js';
import { FACTORY_ADDRESS, PNS_FACTORY } from '../chains.js';
import { resolveBlock } from '../internal/snapshot.js';
import { ZERO_ADDRESS } from './shared.js';
import type { ReadOptions } from '../types.js';

/// One vault and the adapter bound to it, as the chain answers today.
export type VaultAdapter = {
  vault: Address;
  stakingToken: Address;
  /// The field the traversal actually uses: the PNS launch record names the adapter as its fee recipient.
  creatorFeeRecipient: Address | null;
  /// The same address, kept as its own field on purpose. If PNS ever lets the two diverge, that shows up as a
  /// difference here instead of being hidden by the traversal.
  adapter: Address | null;
  launchExists: boolean;
  bound: boolean | null;
  adapterVault: Address | null;
  matches: boolean | null;
};

export type VaultsWithAdapters = {
  blockNumber: bigint;
  factory: Address;
  pnsFactory: Address;
  rows: VaultAdapter[];
  matched: number;
  withoutAdapter: Address[];
};

/**
 * Walks the whole chain: `LavFactory.allVaults` -> each vault's `stakingToken` -> the PNS launch record ->
 * `creatorFeeRecipient`, which is the adapter -> the adapter's own `vault()`, which must point back.
 *
 * There is no registry of adapters and a vault has no back-pointer to its own, so this is the only route on chain
 * and it takes three hops. Everything is pinned to one block, launch reads are shared between vaults of the same
 * token and adapter reads between vaults of the same adapter.
 */
export async function getVaultsWithAdapters(
  client: PublicClient,
  input: ReadOptions & { factory?: Address; pnsFactory?: Address } = {},
): Promise<VaultsWithAdapters> {
  const blockNumber = await resolveBlock(client, input.blockNumber);
  const factory = input.factory ?? FACTORY_ADDRESS;
  const pnsFactory = input.pnsFactory ?? PNS_FACTORY;

  const total = await client.readContract({
    address: factory,
    abi: factoryAbi,
    functionName: 'totalVaults',
    blockNumber,
  });

  const indexes = Array.from({ length: Number(total) }, (_unused, index) => BigInt(index));
  const vaults = await Promise.all(
    indexes.map((index) =>
      client.readContract({
        address: factory,
        abi: factoryAbi,
        functionName: 'allVaults',
        args: [index],
        blockNumber,
      }),
    ),
  );

  const tokens = await Promise.all(
    vaults.map((vault) =>
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'stakingToken', blockNumber }),
    ),
  );

  const launches = new Map<string, { creatorFeeRecipient: Address; exists: boolean } | null>();
  await Promise.all(
    [...new Set(tokens)].map(async (token) => {
      const launch = await client
        .readContract({
          address: pnsFactory,
          abi: pnsFactoryAbi,
          functionName: 'getLaunchedToken',
          args: [token],
          blockNumber,
        })
        .catch(() => null);
      launches.set(
        token.toLowerCase(),
        launch === null ? null : { creatorFeeRecipient: launch.creatorFeeRecipient, exists: launch.exists },
      );
    }),
  );

  const adapters = new Map<string, { bound: boolean; vault: Address } | null>();
  const candidates = [
    ...new Set(
      [...launches.values()]
        .filter((launch): launch is { creatorFeeRecipient: Address; exists: boolean } => launch !== null)
        .filter((launch) => launch.exists && launch.creatorFeeRecipient !== ZERO_ADDRESS)
        .map((launch) => launch.creatorFeeRecipient),
    ),
  ];

  await Promise.all(
    candidates.map(async (adapter) => {
      const [bound, adapterVault] = await Promise.all([
        client
          .readContract({ address: adapter, abi: adapterAbi, functionName: 'bound', blockNumber })
          .catch(() => null),
        client
          .readContract({ address: adapter, abi: adapterAbi, functionName: 'vault', blockNumber })
          .catch(() => null),
      ]);
      adapters.set(
        adapter.toLowerCase(),
        bound === null || adapterVault === null ? null : { bound: bound === true, vault: adapterVault },
      );
    }),
  );

  const rows: VaultAdapter[] = vaults.map((vault, index) => {
    const stakingToken = tokens[index] as Address;
    const launch = launches.get(stakingToken.toLowerCase()) ?? null;
    const recipient =
      launch !== null && launch.exists && launch.creatorFeeRecipient !== ZERO_ADDRESS
        ? launch.creatorFeeRecipient
        : null;
    const adapterInfo = recipient === null ? null : (adapters.get(recipient.toLowerCase()) ?? null);

    return {
      vault,
      stakingToken,
      creatorFeeRecipient: recipient,
      adapter: recipient,
      launchExists: launch?.exists === true,
      bound: adapterInfo === null ? null : adapterInfo.bound,
      adapterVault: adapterInfo === null ? null : adapterInfo.vault,
      matches: adapterInfo === null ? null : adapterInfo.vault.toLowerCase() === vault.toLowerCase(),
    };
  });

  return {
    blockNumber,
    factory,
    pnsFactory,
    rows,
    matched: rows.filter((row) => row.matches === true).length,
    withoutAdapter: rows.filter((row) => row.adapter === null).map((row) => row.vault),
  };
}
