import { type Address, type Hex, type PublicClient } from 'viem';
import { registryAbi } from '../abis/erc6551Registry.js';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { requireChainId } from '../internal/client.js';
import { resolveBlock } from '../internal/snapshot.js';
import type { ReadOptions } from '../types.js';

const ZERO_SALT: Hex = '0x0000000000000000000000000000000000000000000000000000000000000000';
const ZERO_ADDRESS: Address = '0x0000000000000000000000000000000000000000';

/**
 * The ERC-6551 account of a receipt.
 *
 * The address is derived by the registry from (implementation, salt, chainId, tokenContract, tokenId) with
 * salt = bytes32(0). The SDK asks the registry instead of reimplementing create2, because a hand rolled
 * derivation needs the exact proxy bytecode and one wrong byte gives a wrong address with no error at all.
 *
 * The chain id is part of the derivation, so the same receipt on another chain has a different account. tbaOf on
 * the vault asks the same question and is used first: it is one call, and it returns zero for a receipt that does
 * not exist.
 */
export async function getAccountAddress(
  client: PublicClient,
  input: ReadOptions & { vault: Address; tokenId: bigint },
): Promise<Address> {
  const blockNumber = await resolveBlock(client, input.blockNumber);

  const fromVault = await client.readContract({
    address: input.vault,
    abi: vaultAbi,
    functionName: 'tbaOf',
    args: [input.tokenId],
    blockNumber,
  });
  if (fromVault !== ZERO_ADDRESS) return fromVault;

  const [registry, implementation] = await Promise.all([
    client.readContract({
      address: input.vault,
      abi: vaultAbi,
      functionName: 'erc6551Registry',
      blockNumber,
    }),
    client.readContract({
      address: input.vault,
      abi: vaultAbi,
      functionName: 'erc6551Implementation',
      blockNumber,
    }),
  ]);
  if (registry === ZERO_ADDRESS) return ZERO_ADDRESS;

  return client.readContract({
    address: registry,
    abi: registryAbi,
    functionName: 'account',
    args: [implementation, ZERO_SALT, BigInt(requireChainId(client)), input.vault, input.tokenId],
    blockNumber,
  });
}
