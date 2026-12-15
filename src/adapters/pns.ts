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
 * lavADAPTER v1.0.x for a PONS v2 launch paired with an ERC-20 quote token, USDG in the shipped presets.
 *
 * One module, seven calls: read the adapter, pull, sweep the curve, bind, and retry the three owed
 * payouts.
 * The pair token is what
 * the adapter pays in, so a vault bound here must have USDG as its yield token; `prepareBindVault` checks that
 * before the transaction is built.
 */
export function createPnsModule(client: PublicClient) {
  return {
    getState: (adapter: Address, options?: ReadOptions): Promise<AdapterState> =>
      readAdapterState(client, adapter, 'usdg', options?.blockNumber),
    preparePull: (input: PullInput): Promise<PreparedTx> => preparePullTx(client, input, 'usdg'),
    prepareSweepCurve: (input: { adapter: Address; chainId?: number }): Promise<PreparedTx> =>
      prepareSweepCurveTx(client, input, 'usdg'),
    prepareBindVault: (input: BindVaultInput): Promise<PreparedTx> =>
      prepareBindVaultTx(client, input, 'usdg'),
    prepareClaimVaultOwed: (input: { adapter: Address; chainId?: number }): Promise<PreparedTx> =>
      prepareClaimOwedTx(client, { ...input, leg: 'vault' as OwedLeg }, 'usdg'),
    prepareClaimTeamOwed: (input: { adapter: Address; chainId?: number }): Promise<PreparedTx> =>
      prepareClaimOwedTx(client, { ...input, leg: 'team' as OwedLeg }, 'usdg'),
    prepareClaimTreasuryOwed: (input: { adapter: Address; chainId?: number }): Promise<PreparedTx> =>
      prepareClaimOwedTx(client, { ...input, leg: 'treasury' as OwedLeg }, 'usdg'),
  };
}

export type PnsModule = ReturnType<typeof createPnsModule>;

export const getPnsState = (client: PublicClient, adapter: Address, options?: ReadOptions) =>
  readAdapterState(client, adapter, 'usdg', options?.blockNumber);
export const preparePnsPull = (client: PublicClient, input: PullInput) => preparePullTx(client, input, 'usdg');
export const preparePnsSweepCurve = (
  client: PublicClient,
  input: { adapter: Address; chainId?: number },
) => prepareSweepCurveTx(client, input, 'usdg');
export const preparePnsBindVault = (client: PublicClient, input: BindVaultInput) =>
  prepareBindVaultTx(client, input, 'usdg');
export const preparePnsClaimVaultOwed = (
  client: PublicClient,
  input: { adapter: Address; chainId?: number },
) => prepareClaimOwedTx(client, { ...input, leg: 'vault' }, 'usdg');
export const preparePnsClaimTeamOwed = (
  client: PublicClient,
  input: { adapter: Address; chainId?: number },
) => prepareClaimOwedTx(client, { ...input, leg: 'team' }, 'usdg');
export const preparePnsClaimTreasuryOwed = (
  client: PublicClient,
  input: { adapter: Address; chainId?: number },
) => prepareClaimOwedTx(client, { ...input, leg: 'treasury' }, 'usdg');