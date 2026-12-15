import { encodeFunctionData, type Address, type PublicClient } from 'viem';
import { adapterAbi } from '../abis/lavAdapterPns.js';
import { pnsCurveAbi, pnsFactoryAbi } from '../abis/pnsFactory.js';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { requireChainId } from '../internal/client.js';
import { LavSdkError } from '../internal/errors.js';
import { resolveSnapshot } from '../internal/snapshot.js';
import type { PreparedTx } from '../types.js';

export const ZERO_ADDRESS: Address = '0x0000000000000000000000000000000000000000';

/// Which pair the adapter is on. It decides one getter, one payout token and one binding rule, so it is a
/// parameter of the shared reader instead of a runtime probe: the caller always knows which module it holds.
export type AdapterVariant = 'usdg' | 'weth';

export type AdapterState = {
  adapter: Address;
  variant: AdapterVariant;
  blockNumber: bigint;
  blockTimestamp: bigint;
  version: string;
  /// USDG for the ERC-20 variant, WETH for the native one. Every payout of the adapter is made in it.
  paymentToken: Address;
  /// Native ETH sitting on the adapter, unwrapped. Always 0 for the ERC-20 variant, and wrapped by the next
  /// pull() on the native one.
  nativeBalance: bigint;
  escrow: Address;
  pnsFactory: Address;
  lavFactory: Address;
  deployer: Address;
  maxPullPerCall: bigint;
  minPullInterval: bigint;
  sweepMinGas: bigint;
  minVaultShareBps: number;
  protocolShareBps: number;
  bound: boolean;
  vault: Address;
  pnsToken: Address;
  vaultBps: number;
  teamBps: number;
  protocolTreasury: Address;
  teamWallet: Address;
  pendingTeamWallet: Address;
  owed: { vault: bigint; team: bigint; treasury: bigint; total: bigint };
  lastPull: bigint;
  nextPullAt: bigint | null;
  canPull: boolean;
};

/**
 * One read of one adapter, in one pinned block.
 *
 * Shared by both modules because the two contracts differ in a single getter and in the payout token: `usdg()`
 * for the ERC-20 pair, `weth()` plus a native balance for the native one. Everything else is the same code on
 * chain, so writing it twice would only create two places to drift.
 */
export async function readAdapterState(
  client: PublicClient,
  adapter: Address,
  variant: AdapterVariant,
  blockNumber?: bigint,
): Promise<AdapterState> {
  const snapshot = await resolveSnapshot<{ timestamp: bigint }>(client, blockNumber);
  const at = snapshot.blockNumber;

  const read = async <T>(functionName: string): Promise<T | null> =>
    client
      .readContract({ address: adapter, abi: adapterAbi, functionName, blockNumber: at } as never)
      .then((value) => value as T)
      .catch(() => null);

  const [
    version,
    escrow,
    pnsFactory,
    lavFactory,
    deployer,
    maxPullPerCall,
    minPullInterval,
    sweepMinGas,
    minVaultShareBps,
    protocolShareBps,
    bound,
    vault,
    pnsToken,
    vaultBps,
    teamBps,
    protocolTreasury,
    teamWallet,
    pendingTeamWallet,
    vaultOwed,
    teamOwed,
    treasuryOwed,
    lastPull,
    usdg,
    weth,
    nativeBalance,
  ] = await Promise.all([
    read<string>('VERSION'),
    read<Address>('escrow'),
    read<Address>('pnsFactory'),
    read<Address>('lavFactory'),
    read<Address>('deployer'),
    read<bigint>('maxPullPerCall'),
    read<bigint>('minPullInterval'),
    read<bigint>('SWEEP_MIN_GAS'),
    read<number | bigint>('MIN_VAULT_SHARE_BPS'),
    read<number | bigint>('PROTOCOL_SHARE_BPS'),
    read<boolean>('bound'),
    read<Address>('vault'),
    read<Address>('pnsToken'),
    read<number | bigint>('vaultBps'),
    read<number | bigint>('teamBps'),
    read<Address>('protocolTreasury'),
    read<Address>('teamWallet'),
    read<Address>('pendingTeamWallet'),
    read<bigint>('vaultOwed'),
    read<bigint>('teamOwed'),
    read<bigint>('treasuryOwed'),
    read<bigint>('lastPull'),
    variant === 'usdg' ? read<Address>('usdg') : Promise.resolve(null),
    variant === 'weth' ? read<Address>('weth') : Promise.resolve(null),
    variant === 'weth'
      ? client.getBalance({ address: adapter, blockNumber: at }).catch(() => 0n)
      : Promise.resolve(0n),
  ]);

  if (version === null || deployer === null) {
    throw new Error('Not a lavADAPTER at ' + adapter + ': VERSION or deployer did not answer');
  }

  const paymentToken = (variant === 'usdg' ? usdg : weth) ?? ZERO_ADDRESS;
  const isBound = bound === true;
  const interval = minPullInterval ?? 0n;
  const last = lastPull ?? 0n;
  const nextPullAt = isBound ? last + interval : null;

  return {
    adapter,
    variant,
    blockNumber: at,
    blockTimestamp: snapshot.block.timestamp,
    version,
    paymentToken,
    nativeBalance: nativeBalance ?? 0n,
    escrow: escrow ?? ZERO_ADDRESS,
    pnsFactory: pnsFactory ?? ZERO_ADDRESS,
    lavFactory: lavFactory ?? ZERO_ADDRESS,
    deployer,
    maxPullPerCall: maxPullPerCall ?? 0n,
    minPullInterval: interval,
    sweepMinGas: sweepMinGas ?? 400_000n,
    minVaultShareBps: Number(minVaultShareBps ?? 10),
    protocolShareBps: Number(protocolShareBps ?? 1_000),
    bound: isBound,
    vault: vault ?? ZERO_ADDRESS,
    pnsToken: pnsToken ?? ZERO_ADDRESS,
    vaultBps: Number(vaultBps ?? 0),
    teamBps: Number(teamBps ?? 0),
    protocolTreasury: protocolTreasury ?? ZERO_ADDRESS,
    teamWallet: teamWallet ?? ZERO_ADDRESS,
    pendingTeamWallet: pendingTeamWallet ?? ZERO_ADDRESS,
    owed: {
      vault: vaultOwed ?? 0n,
      team: teamOwed ?? 0n,
      treasury: treasuryOwed ?? 0n,
      total: (vaultOwed ?? 0n) + (teamOwed ?? 0n) + (treasuryOwed ?? 0n),
    },
    lastPull: last,
    nextPullAt,
    canPull: isBound && nextPullAt !== null && snapshot.block.timestamp >= nextPullAt,
  };
}


export type PullInput = { adapter: Address; chainId?: number };

/**
 * The pull, identical on both contracts down to the calldata: it takes no arguments and carries no value.
 *
 * On the native variant this is also the call that wraps: whatever ETH sits on the adapter is turned into WETH
 * inside pull() before the split, so the SDK never builds a wrap transaction of its own.
 */
export async function preparePullTx(
  client: PublicClient,
  input: PullInput,
  variant: AdapterVariant,
): Promise<PreparedTx> {
  const state = await readAdapterState(client, input.adapter, variant);
  if (!state.bound) {
    throw new LavSdkError('BAD_INPUT', 'Adapter is not bound to a vault yet, pull() would return 0');
  }
  if (!state.canPull) {
    const wait =
      state.nextPullAt === null ? 'unknown' : (state.nextPullAt - state.blockTimestamp).toString();
    throw new LavSdkError('BAD_INPUT', 'Pull interval is still closed, ' + wait + ' seconds left');
  }

  return {
    kind: 'adapter-pull',
    chainId: input.chainId ?? requireChainId(client),
    to: input.adapter,
    data: encodeFunctionData({ abi: adapterAbi, functionName: 'pull' }),
    value: 0n,
    description:
      variant === 'weth'
        ? 'Claim ETH from the PNS escrow, wrap it into WETH and split'
        : 'Claim the pair token from the PNS escrow and split',
    expected: { maxPullPerCall: state.maxPullPerCall, owedTotal: state.owed.total },
  };
}

export type BindVaultInput = {
  adapter: Address;
  vault: Address;
  token: Address;
  teamWallet: Address;
  vaultBps: number;
  /// Optional. When given, it is compared with the adapter deployer, the only account allowed to bind.
  account?: Address;
  chainId?: number;
};

/**
 * The one time binding, identical on both contracts except for one rule: the launch's pair token.
 *
 * The ERC-20 variant requires the launch to be paired with its own payment token, the native variant requires
 * the pair to be the zero address, which is how PNS reports a native ETH launch. Both require the vault's yield
 * token to be the payment token, so a WETH vault and a USDG vault can never be bound to the wrong adapter.
 */
export async function prepareBindVaultTx(
  client: PublicClient,
  input: BindVaultInput,
  variant: AdapterVariant,
): Promise<PreparedTx> {
  const state = await readAdapterState(client, input.adapter, variant);

  if (state.bound) throw new LavSdkError('BAD_INPUT', 'Adapter is already bound');
  if (input.account !== undefined && input.account.toLowerCase() !== state.deployer.toLowerCase()) {
    throw new LavSdkError('BAD_INPUT', 'Only the adapter deployer can bind it: ' + state.deployer);
  }
  if (input.vaultBps < state.minVaultShareBps) {
    throw new LavSdkError(
      'BAD_INPUT',
      'Vault share ' + input.vaultBps + ' bps is below the floor ' + state.minVaultShareBps + ' bps',
    );
  }

  const [yieldToken, launch] = await Promise.all([
    client.readContract({ address: input.vault, abi: vaultAbi, functionName: 'yieldToken' }),
    client
      .readContract({
        address: state.pnsFactory,
        abi: pnsFactoryAbi,
        functionName: 'getLaunchedToken',
        args: [input.token],
      })
      .catch(() => null),
  ]);

  if (yieldToken.toLowerCase() !== state.paymentToken.toLowerCase()) {
    throw new LavSdkError(
      'BAD_INPUT',
      'The vault yield token is ' + yieldToken + ', the adapter pays in ' + state.paymentToken,
    );
  }
  if (launch === null || !launch.exists) {
    throw new LavSdkError('BAD_INPUT', 'Token is not a PNS launch: ' + input.token);
  }
  const wantPair = variant === 'weth' ? ZERO_ADDRESS : state.paymentToken;
  if (launch.pairToken.toLowerCase() !== wantPair.toLowerCase()) {
    throw new LavSdkError(
      'BAD_INPUT',
      'Launch pair token is ' + launch.pairToken + ', this adapter binds ' + wantPair,
    );
  }

  return {
    kind: 'adapter-bind',
    chainId: input.chainId ?? requireChainId(client),
    to: input.adapter,
    data: encodeFunctionData({
      abi: adapterAbi,
      functionName: 'bindVault',
      args: [input.vault, input.token, input.teamWallet, input.vaultBps],
    }),
    value: 0n,
    description: 'Bind the adapter to a vault and freeze the split, once',
    expected: { vaultBps: BigInt(input.vaultBps) },
  };
}

export type OwedLeg = 'vault' | 'team' | 'treasury';

/// The two owed retries. Each bucket is separate on chain and is never re-split, so each leg has its own call.
export async function prepareClaimOwedTx(
  client: PublicClient,
  input: { adapter: Address; leg: OwedLeg; chainId?: number },
  variant: AdapterVariant,
): Promise<PreparedTx> {
  const state = await readAdapterState(client, input.adapter, variant);
  const amount = state.owed[input.leg];
  if (amount === 0n) {
    throw new LavSdkError('BAD_INPUT', 'Nothing owed on the ' + input.leg + ' leg');
  }

  return {
    kind: 'adapter-claim',
    chainId: input.chainId ?? requireChainId(client),
    to: input.adapter,
    data: encodeFunctionData({
      abi: adapterAbi,
      functionName:
      input.leg === 'vault' ? 'claimVaultOwed' : input.leg === 'team' ? 'claimTeamOwed' : 'claimTreasuryOwed',
    }),
    value: 0n,
    description: 'Retry the ' + input.leg + ' payout that failed earlier',
    expected: { amount },
  };
}

/**
 * Builds `sweepCurve()`, the call that pushes fees accrued on the bonding curve into the PNS escrow.
 *
 * Needed only while a token is still on its curve: once the curve has graduated there is nothing to sweep there,
 * and the contract answers `false` instead of reverting. Two pre-flights turn a wasted transaction into a clear
 * refusal: a launch with no curve at all, and a curve that already graduated. The gas floor the contract enforces
 * is returned as `gasFloor` for the transaction's gas limit, because the contract reverts with `InsufficientGas`
 * when less than `SWEEP_MIN_GAS` is left for the curve call.
 */
export async function prepareSweepCurveTx(
  client: PublicClient,
  input: { adapter: Address; chainId?: number },
  variant: AdapterVariant,
): Promise<PreparedTx> {
  const state = await readAdapterState(client, input.adapter, variant);
  if (!state.bound) {
    throw new LavSdkError('BAD_INPUT', 'Adapter is not bound to a vault yet, sweepCurve() would return false');
  }

  const launch = await client
    .readContract({
      address: state.pnsFactory,
      abi: pnsFactoryAbi,
      functionName: 'getLaunchedToken',
      args: [state.pnsToken],
    })
    .catch(() => null);

  if (launch === null || !launch.exists) {
    throw new LavSdkError('BAD_INPUT', 'Bound token is not a PNS launch: ' + state.pnsToken);
  }
  if (launch.curve === ZERO_ADDRESS) {
    throw new LavSdkError('BAD_INPUT', 'Launch has no bonding curve, nothing to sweep');
  }

  const graduated = await client
    .readContract({ address: launch.curve, abi: pnsCurveAbi, functionName: 'graduated' })
    .catch(() => false);
  if (graduated) {
    throw new LavSdkError('BAD_INPUT', 'Curve has graduated, sweepCurve() would return false');
  }

  return {
    kind: 'adapter-sweep',
    chainId: input.chainId ?? requireChainId(client),
    to: input.adapter,
    data: encodeFunctionData({ abi: adapterAbi, functionName: 'sweepCurve' }),
    value: 0n,
    description: 'Push accrued curve fees into the PNS escrow',
    expected: { gasFloor: state.sweepMinGas },
  };
}
