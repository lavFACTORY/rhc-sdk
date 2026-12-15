import { encodeFunctionData, type Address, type PublicClient } from 'viem';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { requireChainId } from '../internal/client.js';
import { SlippageError } from '../internal/errors.js';
import { getPosition } from './position.js';
import type { PreparedTx, ReadOptions } from '../types.js';

export type RagequitInput = ReadOptions & {
  vault: Address;
  tokenId: bigint;
  /// Wallet that signs. Must own the receipt or be approved for it.
  account: Address;
  /// Floor for the body leg, in staking token units. A local guard, not a contract argument.
  minBodyOut?: bigint;
  /// Floor for the yield leg, in yield token units. Separate, because the two legs are different tokens.
  minYieldOut?: bigint;
};

/**
 * Builds the exit transaction.
 *
 * ragequit takes the token id and nothing else: there is no minOut parameter on the contract, and the ninety
 * five five split is computed on chain. A floor therefore cannot travel with the call. What happens here instead
 * is a simulation, a comparison of the returned payouts with the caller's floors, and a refusal to build the
 * transaction when the result is short.
 *
 * The simulation also catches a quiet case: when the yield token refuses the transfer, ragequit does not revert,
 * it emits YieldPayoutFailed and returns a zero yield leg. That is why the simulated yield is compared with the
 * claimable yield as well.
 */
export async function prepareRagequit(
  client: PublicClient,
  input: RagequitInput,
): Promise<PreparedTx> {
  const chainId = requireChainId(client);
  const position = await getPosition(client, {
    vault: input.vault,
    tokenId: input.tokenId,
    blockNumber: input.blockNumber,
  });

  const simulation = await client.simulateContract({
    account: input.account,
    address: input.vault,
    abi: vaultAbi,
    functionName: 'ragequit',
    args: [input.tokenId],
  });

  const bodyPayout = simulation.result[0];
  const yieldPayout = simulation.result[1];

  if (input.minBodyOut !== undefined && bodyPayout < input.minBodyOut) {
    throw new SlippageError('body', bodyPayout, input.minBodyOut);
  }
  if (input.minYieldOut !== undefined && yieldPayout < input.minYieldOut) {
    throw new SlippageError('yield', yieldPayout, input.minYieldOut);
  }
  if (yieldPayout < position.pendingYield) {
    throw new SlippageError('yield', yieldPayout, position.pendingYield);
  }

  return {
    kind: 'ragequit',
    chainId,
    to: input.vault,
    data: encodeFunctionData({
      abi: vaultAbi,
      functionName: 'ragequit',
      args: [input.tokenId],
    }),
    value: 0n,
    description: 'Exit the position: body minus the five percent burn, plus the yield leg',
    expected: {
      bodyPayout,
      yieldPayout,
      burnAmount: position.exit.burnAmount,
      grossBody: position.exit.grossBody,
    },
  };
}
