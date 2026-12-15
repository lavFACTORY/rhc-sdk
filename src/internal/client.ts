import type { PublicClient } from 'viem';
import { LavSdkError } from './errors.js';

/// A prepared transaction carries a chain id, so the client has to know its chain. Reading it from the client
/// avoids a network round trip per call and makes a misconfigured client fail loudly instead of quietly.
export function requireChainId(client: PublicClient): number {
  const chainId = client.chain?.id;
  if (chainId === undefined) {
    throw new LavSdkError('NO_CHAIN', 'PublicClient has no chain, pass one to createPublicClient');
  }
  return chainId;
}
