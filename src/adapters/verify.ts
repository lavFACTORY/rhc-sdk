import type { Address, PublicClient } from 'viem';
import { factoryAbi } from '../abis/lavFactory.js';
import { ZERO_ADDRESS, readAdapterState, type AdapterState, type AdapterVariant } from './shared.js';
import type { ReadOptions } from '../types.js';

export type BindingVerdict = {
  adapter: Address;
  variant: AdapterVariant;
  blockNumber: bigint;
  ok: boolean;
  problems: string[];
  version: string;
  boundVault: Address;
  pnsToken: Address;
  teamWallet: Address;
  vaultBps: number;
  teamBps: number;
  vaultFromFactory: boolean;
};

/**
 * Checks a claimed adapter before a caller trusts it.
 *
 * Nothing registers adapters on chain and a vault has no back-pointer to its own, so an address always comes from
 * outside, from the project's launch record. The most the SDK can do is verify the claim, and it says which pair
 * it found: the variant is detected from the getter that answers, `usdg()` or `weth()`.
 */
export async function verifyAdapterBinding(
  client: PublicClient,
  input: ReadOptions & { adapter: Address; vault?: Address },
): Promise<BindingVerdict> {
  const probe = await readAdapterState(client, input.adapter, 'usdg', input.blockNumber);
  const state =
    probe.paymentToken === ZERO_ADDRESS
      ? await readAdapterState(client, input.adapter, 'weth', input.blockNumber)
      : probe;

  const vaultFromFactory =
    state.bound && state.vault !== ZERO_ADDRESS
      ? await client
          .readContract({
            address: state.lavFactory,
            abi: factoryAbi,
            functionName: 'isVault',
            args: [state.vault],
            blockNumber: state.blockNumber,
          })
          .catch(() => false)
      : false;

  const problems: string[] = [];
  if (!state.bound) problems.push('adapter is not bound to any vault');
  if (input.vault !== undefined && state.bound && input.vault.toLowerCase() !== state.vault.toLowerCase()) {
    problems.push('adapter is bound to ' + state.vault + ', not to ' + input.vault);
  }
  if (state.bound && !vaultFromFactory) {
    problems.push('bound vault ' + state.vault + ' is not registered with LavFactory ' + state.lavFactory);
  }
  if (state.vaultBps < state.minVaultShareBps) {
    problems.push('vault share ' + state.vaultBps + ' bps is below the floor ' + state.minVaultShareBps);
  }
  if (state.vaultBps + state.teamBps > 10_000) {
    problems.push('shares add up to ' + (state.vaultBps + state.teamBps) + ' bps, above 10000');
  }
  if (state.teamWallet === ZERO_ADDRESS) problems.push('team wallet is the zero address');

  return {
    adapter: input.adapter,
    variant: state.variant,
    blockNumber: state.blockNumber,
    ok: problems.length === 0,
    problems,
    version: state.version,
    boundVault: state.vault,
    pnsToken: state.pnsToken,
    teamWallet: state.teamWallet,
    vaultBps: state.vaultBps,
    teamBps: state.teamBps,
    vaultFromFactory,
  };
}
