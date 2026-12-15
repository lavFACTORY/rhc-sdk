import type { PublicClient } from 'viem';
import { descriptorAbi } from '../abis/lavDescriptor.js';
import { readDescriptorCard, typedTraits } from './card.js';

/// The renderer, bound to one client. The same module serves a vault and a staking receipt: the renderer takes the
/// collection as an argument, so nothing here is specific to either.
export function createDescriptorModule(client: PublicClient) {
  return {
    abi: descriptorAbi,
    card: (input: Parameters<typeof readDescriptorCard>[1]) => readDescriptorCard(client, input),
    traits: typedTraits,
  };
}

export type DescriptorModule = ReturnType<typeof createDescriptorModule>;
export { readDescriptorCard, typedTraits } from './card.js';
