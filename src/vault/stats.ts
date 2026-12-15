import type { Address, PublicClient } from 'viem';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { resolveSnapshot } from '../internal/snapshot.js';
import type { ReadOptions, VaultStats } from '../types.js';

/**
 * Everything a dashboard needs from one vault, in one pinned block.
 *
 * There is no pointsRampActive and no earlySweepTax getter on this contract, so the SDK does not invent them.
 * What exists is the stream (rewardRate, periodFinish, unstreamedYield) and the fee constants, and that is what
 * this returns.
 */
export async function getVaultStats(
  client: PublicClient,
  input: ReadOptions & { vault: Address },
): Promise<VaultStats> {
  const { blockNumber, block } = await resolveSnapshot<{ timestamp: bigint }>(client, input.blockNumber);
  const vault = input.vault;

  const [
    name,
    symbol,
    stakingToken,
    yieldToken,
    creator,
    owner,
    descriptor,
    protocolTreasury,
    factory,
    erc6551Registry,
    erc6551Implementation,
    totalBody,
    totalShares,
    nextTokenId,
    accYieldPerShare,
    currentAccYieldPerShare,
    accountedYieldBalance,
    protocolYieldOwed,
    rewardRate,
    periodFinish,
    lastUpdateTime,
    unstreamedYield,
    streamDuration,
    ragequitBurnBps,
    taxProtocolShareBps,
    yieldProtocolFeeBps,
    bpsDenominator,
    shareOffset,
    yieldScale,
    totalBurned,
    lockedBurn,
    totalTaxReceived,
    totalTaxToBody,
    totalTaxToProtocol,
    totalYieldDistributed,
    totalYieldToProtocol,
  ] = await Promise.all([
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'name', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'symbol', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'stakingToken', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'yieldToken', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'creator', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'owner', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'descriptor', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'protocolTreasury', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'factory', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'erc6551Registry', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'erc6551Implementation', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalBody', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalShares', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'nextTokenId', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'accYieldPerShare', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'currentAccYieldPerShare', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'accountedYieldBalance', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'protocolYieldOwed', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'rewardRate', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'periodFinish', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'lastUpdateTime', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'unstreamedYield', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'STREAM_DURATION', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'RAGEQUIT_BURN_BPS', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'TAX_PROTOCOL_SHARE_BPS', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'YIELD_PROTOCOL_FEE_BPS', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'BPS_DENOMINATOR', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'SHARE_OFFSET', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'yieldScale', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalBurned', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'lockedBurn', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalTaxReceived', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalTaxToBody', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalTaxToProtocol', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalYieldDistributed', blockNumber }),
    client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalYieldToProtocol', blockNumber }),
  ]);

  const active = rewardRate > 0n && periodFinish > block.timestamp;

  return {
    vault,
    blockNumber,
    blockTimestamp: block.timestamp,
    name,
    symbol,
    stakingToken,
    yieldToken,
    creator,
    owner,
    descriptor,
    protocolTreasury,
    factory,
    erc6551Registry,
    erc6551Implementation,
    totalBody,
    totalShares,
    nextTokenId,
    bodyPerShare: totalShares === 0n ? null : (totalBody * 10n ** 18n) / totalShares,
    accYieldPerShare,
    currentAccYieldPerShare,
    accountedYieldBalance,
    protocolYieldOwed,
    stream: {
      rewardRate,
      periodFinish,
      lastUpdateTime,
      unstreamedYield,
      streamDuration,
      active,
      endsIn: active ? periodFinish - block.timestamp : null,
    },
    params: {
      ragequitBurnBps,
      taxProtocolShareBps,
      yieldProtocolFeeBps,
      bpsDenominator,
      shareOffset,
      yieldScale,
    },
    totals: {
      totalBurned,
      lockedBurn,
      totalTaxReceived,
      totalTaxToBody,
      totalTaxToProtocol,
      totalYieldDistributed,
      totalYieldToProtocol,
    },
  };
}
