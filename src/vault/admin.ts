import { encodeFunctionData, type Address, type PublicClient } from 'viem';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { requireChainId } from '../internal/client.js';
import type { PreparedTx } from '../types.js';

/**
 * Owner calls of the vault. They are cosmetic: the descriptor, the base URI, the collection info and the palette
 * are display only. No pause, no fee control, and the fee constants cannot be changed by anyone.
 *
 * setContractURI and setPalette stop working after freezeContractURI, which cannot be undone.
 */
export type VaultAdminInput = {
  vault: Address;
  chainId?: number;
};

function chainOf(client: PublicClient, input: VaultAdminInput): number {
  return input.chainId ?? requireChainId(client);
}

export async function prepareSetDescriptor(
  client: PublicClient,
  input: VaultAdminInput & { descriptor: Address },
): Promise<PreparedTx> {
  return {
    kind: 'admin',
    chainId: chainOf(client, input),
    to: input.vault,
    data: encodeFunctionData({
      abi: vaultAbi,
      functionName: 'setDescriptor',
      args: [input.descriptor],
    }),
    value: 0n,
    description: 'Bind a descriptor to the vault',
  };
}

export async function prepareSetBaseURI(
  client: PublicClient,
  input: VaultAdminInput & { baseURI: string },
): Promise<PreparedTx> {
  return {
    kind: 'admin',
    chainId: chainOf(client, input),
    to: input.vault,
    data: encodeFunctionData({
      abi: vaultAbi,
      functionName: 'setBaseURI',
      args: [input.baseURI],
    }),
    value: 0n,
    description: 'Set the fallback base URI of the vault',
  };
}

export async function prepareSetContractURI(
  client: PublicClient,
  input: VaultAdminInput & { contractURI: string },
): Promise<PreparedTx> {
  return {
    kind: 'admin',
    chainId: chainOf(client, input),
    to: input.vault,
    data: encodeFunctionData({
      abi: vaultAbi,
      functionName: 'setContractURI',
      args: [input.contractURI],
    }),
    value: 0n,
    description: 'Set the collection info marketplaces display',
  };
}

export async function prepareSetPalette(
  client: PublicClient,
  input: VaultAdminInput & { index: number },
): Promise<PreparedTx> {
  return {
    kind: 'admin',
    chainId: chainOf(client, input),
    to: input.vault,
    data: encodeFunctionData({
      abi: vaultAbi,
      functionName: 'setPalette',
      args: [input.index],
    }),
    value: 0n,
    description: 'Set the card palette for receipts minted from now on',
  };
}

export async function prepareFreezeContractURI(
  client: PublicClient,
  input: VaultAdminInput,
): Promise<PreparedTx> {
  return {
    kind: 'admin',
    chainId: chainOf(client, input),
    to: input.vault,
    data: encodeFunctionData({ abi: vaultAbi, functionName: 'freezeContractURI' }),
    value: 0n,
    description: 'Freeze the collection info for good',
  };
}

export async function prepareTransferOwnership(
  client: PublicClient,
  input: VaultAdminInput & { newOwner: Address },
): Promise<PreparedTx> {
  return {
    kind: 'admin',
    chainId: chainOf(client, input),
    to: input.vault,
    data: encodeFunctionData({
      abi: vaultAbi,
      functionName: 'transferOwnership',
      args: [input.newOwner],
    }),
    value: 0n,
    description: 'Transfer vault ownership',
  };
}
