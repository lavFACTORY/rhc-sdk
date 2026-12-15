import type { Address, PublicClient } from 'viem';
import { erc20Abi } from '../abis/erc20.js';
import { resolveBlock } from '../internal/snapshot.js';
import type { ReadOptions, TokenMeta } from '../types.js';

/// Token metadata with a tolerant read: a token without name() or decimals() answers with an empty string and
/// 18, which is the assumption the vault itself makes for the yield token when the call fails.
export async function getTokenMeta(
  client: PublicClient,
  input: ReadOptions & { token: Address },
): Promise<TokenMeta> {
  const blockNumber = await resolveBlock(client, input.blockNumber);

  const [name, symbol, decimals] = await Promise.all([
    client
      .readContract({ address: input.token, abi: erc20Abi, functionName: 'name', blockNumber })
      .catch(() => ''),
    client
      .readContract({ address: input.token, abi: erc20Abi, functionName: 'symbol', blockNumber })
      .catch(() => ''),
    client
      .readContract({ address: input.token, abi: erc20Abi, functionName: 'decimals', blockNumber })
      .catch(() => 18),
  ]);

  return { address: input.token, name, symbol, decimals };
}
