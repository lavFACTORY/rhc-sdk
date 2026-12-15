import type { Address, PublicClient } from 'viem';
import {
  prepareBindVaultTx,
  prepareClaimOwedTx,
  preparePullTx,
  prepareSweepCurveTx,
  readAdapterState,
  type AdapterState,
  type BindVaultInput,
  type OwedLeg,
  type PullInput,
} from './shared.js';
import type { PreparedTx, ReadOptions } from '../types.js';

/**
 * lavADAPTER v1.0.x for a PONS v2 launch paired with native ETH.
 *
 * The same seven calls as the USDG module, with three differences that are not cosmetic:
 *
 * - The adapter pays in WETH, never in ETH. It accepts ETH through `receive()`, wraps all of it with
 *   `weth.deposit()` inside `pull()`, and every payout leaves as WETH. `getState` reports the native balance
 *   separately from the payment token, so a caller can see ETH waiting to be wrapped.
 * - A vault bound here must have WETH as its yield token, and the launch pair must be the zero address, which is
 *   how PNS reports a native ETH launch. `prepareBindVault` checks both.
 * - `pull()` still carries no value: the ETH it wraps is what the escrow sends or what someone transferred to the
 *   adapter, not something the caller has to attach.
 */
export function createPnsEthModule(client: PublicClient) {
  return {
    getState: (adapter: Address, options?: ReadOptions): Promise<AdapterState> =>
      readAdapterState(client, adapter, 'weth', options?.blockNumber),
    preparePull: (input: PullInput): Promise<PreparedTx> => preparePullTx(client, input, 'weth'),
    prepareSweepCurve: (input: { adapter: Address; chainId?: number }): Promise<PreparedTx> =>
      prepareSweepCurveTx(client, input, 'weth'),
    prepareBindVault: (input: BindVaultInput): Promise<PreparedTx> =>
      prepareBindVaultTx(client, input, 'weth'),
    prepareClaimVaultOwed: (input: { adapter: Address; chainId?: number }): Promise<PreparedTx> =>
      prepareClaimOwedTx(client, { ...input, leg: 'vault' as OwedLeg }, 'weth'),
    prepareClaimTeamOwed: (input: { adapter: Address; chainId?: number }): Promise<PreparedTx> =>
      prepareClaimOwedTx(client, { ...input, leg: 'team' as OwedLeg }, 'weth'),
    prepareClaimTreasuryOwed: (input: { adapter: Address; chainId?: number }): Promise<PreparedTx> =>
      prepareClaimOwedTx(client, { ...input, leg: 'treasury' as OwedLeg }, 'weth'),
  };
}

export type PnsEthModule = ReturnType<typeof createPnsEthModule>;

export const getPnsEthState = (client: PublicClient, adapter: Address, options?: ReadOptions) =>
  readAdapterState(client, adapter, 'weth', options?.blockNumber);
export const preparePnsEthPull = (client: PublicClient, input: PullInput) =>
  preparePullTx(client, input, 'weth');
export const preparePnsEthSweepCurve = (
  client: PublicClient,
  input: { adapter: Address; chainId?: number },
) => prepareSweepCurveTx(client, input, 'weth');
export const preparePnsEthBindVault = (client: PublicClient, input: BindVaultInput) =>
  prepareBindVaultTx(client, input, 'weth');
export const preparePnsEthClaimVaultOwed = (
  client: PublicClient,
  input: { adapter: Address; chainId?: number },
) => prepareClaimOwedTx(client, { ...input, leg: 'vault' }, 'weth');
export const preparePnsEthClaimTeamOwed = (
  client: PublicClient,
  input: { adapter: Address; chainId?: number },
) => prepareClaimOwedTx(client, { ...input, leg: 'team' }, 'weth');
export const preparePnsEthClaimTreasuryOwed = (
  client: PublicClient,
  input: { adapter: Address; chainId?: number },
) => prepareClaimOwedTx(client, { ...input, leg: 'treasury' }, 'weth');
