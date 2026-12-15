import type { Address, PublicClient } from 'viem';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { resolveBlock } from '../internal/snapshot.js';
import type { Position, ReadOptions } from '../types.js';

/**
 * Reads a receipt position and the exit numbers in one pinned block.
 *
 * positionOf already returns the body and the claimable yield. The five percent burn is computed here from the
 * vault's own RAGEQUIT_BURN_BPS and BPS_DENOMINATOR, not from a constant copied into the SDK: a copy would drift
 * the moment a vault is deployed with different parameters.
 *
 * The call reverts for a receipt that does not exist, because positionOf is guarded by ownerOf on the vault.
 */
export async function getPosition(
  client: PublicClient,
  input: ReadOptions & { vault: Address; tokenId: bigint },
): Promise<Position> {
  const blockNumber = await resolveBlock(client, input.blockNumber);
  const vault = input.vault;

  const [position, pendingYield, owner, tba, meta] = await Promise.all([
    client.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: 'positionOf',
      args: [input.tokenId],
      blockNumber,
    }),
    client.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: 'pendingYieldOf',
      args: [input.tokenId],
      blockNumber,
    }),
    client.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: 'ownerOf',
      args: [input.tokenId],
      blockNumber,
    }),
    client.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: 'tbaOf',
      args: [input.tokenId],
      blockNumber,
    }),
    readVaultMeta(client, vault, blockNumber),
  ]);

  const shares = position[0];
  const currentBody = position[1];
  const claimableYield = position[2];
  const initialDeposit = position[3];
  const depositTimestamp = position[4];

  const burnAmount =
    meta.bpsDenominator === 0n ? 0n : (currentBody * meta.ragequitBurnBps) / meta.bpsDenominator;

  return {
    vault,
    tokenId: input.tokenId,
    blockNumber,
    owner,
    tba,
    shares,
    currentBody,
    claimableYield,
    initialDeposit,
    depositTimestamp,
    pendingYield,
    bodyPerShare: meta.totalShares === 0n ? null : (meta.totalBody * 10n ** 18n) / meta.totalShares,
    exit: {
      grossBody: currentBody,
      burnAmount,
      bodyPayout: currentBody - burnAmount,
      yieldPayout: pendingYield,
      burnBps: meta.ragequitBurnBps,
      bpsDenominator: meta.bpsDenominator,
    },
    tokens: {
      staking: meta.stakingToken,
      yield: meta.yieldToken,
      yieldScale: meta.yieldScale,
      name: meta.name,
      symbol: meta.symbol,
    },
  };
}

export type VaultMeta = {
  name: string;
  symbol: string;
  stakingToken: Address;
  yieldToken: Address;
  yieldScale: bigint;
  totalBody: bigint;
  totalShares: bigint;
  ragequitBurnBps: bigint;
  bpsDenominator: bigint;
};

/// The handful of values getPosition needs, read at the same block as the position itself.
export async function readVaultMeta(
  client: PublicClient,
  vault: Address,
  blockNumber: bigint,
): Promise<VaultMeta> {
  const [name, symbol, stakingToken, yieldToken, yieldScale, totalBody, totalShares, burnBps, denominator] =
    await Promise.all([
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'name', blockNumber }),
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'symbol', blockNumber }),
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'stakingToken', blockNumber }),
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'yieldToken', blockNumber }),
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'yieldScale', blockNumber }),
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalBody', blockNumber }),
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'totalShares', blockNumber }),
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'RAGEQUIT_BURN_BPS', blockNumber }),
      client.readContract({ address: vault, abi: vaultAbi, functionName: 'BPS_DENOMINATOR', blockNumber }),
    ]);

  return {
    name,
    symbol,
    stakingToken,
    yieldToken,
    yieldScale,
    totalBody,
    totalShares,
    ragequitBurnBps: burnBps,
    bpsDenominator: denominator,
  };
}
