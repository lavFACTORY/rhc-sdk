import type { Address, PublicClient } from 'viem';
import { factoryAbi } from '../abis/lavFactory.js';
import { resolveBlock } from '../internal/snapshot.js';
import type { ReadOptions } from '../types.js';

/**
 * The vaults the factory created, oldest first.
 *
 * isVault on the factory means "created by this contract". It does not mean reviewed and it does not mean safe,
 * so nothing here renames it into a stronger claim.
 */
export async function listVaults(
  client: PublicClient,
  input: ReadOptions & { factory: Address },
): Promise<Address[]> {
  const blockNumber = await resolveBlock(client, input.blockNumber);
  const total = await client.readContract({
    address: input.factory,
    abi: factoryAbi,
    functionName: 'totalVaults',
    blockNumber,
  });

  const indexes = Array.from({ length: Number(total) }, (_unused, index) => BigInt(index));
  return Promise.all(
    indexes.map((index) =>
      client.readContract({
        address: input.factory,
        abi: factoryAbi,
        functionName: 'allVaults',
        args: [index],
        blockNumber,
      }),
    ),
  );
}

/// The contract answers with a fresh array, but viem types every decoded array as readonly, because the decoder
/// owns it. The copy makes the return value mutable, which is what a caller sorting or filtering it expects, so
/// the public signature stays Address[] instead of pushing readonly into the API.
export async function getVaultsByToken(
  client: PublicClient,
  input: ReadOptions & { factory: Address; token: Address },
): Promise<Address[]> {
  const blockNumber = await resolveBlock(client, input.blockNumber);
  const vaults = await client.readContract({
    address: input.factory,
    abi: factoryAbi,
    functionName: 'getVaultsByToken',
    args: [input.token],
    blockNumber,
  });
  return [...vaults];
}

/// The anti spam fee, forwarded to the treasury. Fixed at 0.002 ETH by the factory, read rather than assumed.
export async function getCreationFee(
  client: PublicClient,
  input: ReadOptions & { factory: Address },
): Promise<bigint> {
  const blockNumber = await resolveBlock(client, input.blockNumber);
  return client.readContract({
    address: input.factory,
    abi: factoryAbi,
    functionName: 'CREATION_FEE',
    blockNumber,
  });
}
