import {
  encodeFunctionData,
  parseEventLogs,
  type Address,
  type PublicClient,
  type TransactionReceipt,
} from 'viem';
import { factoryAbi } from '../abis/lavFactory.js';
import { requireChainId } from '../internal/client.js';
import { LavSdkError } from '../internal/errors.js';
import type { PreparedTx, ReadOptions } from '../types.js';

export type DeployVaultInput = ReadOptions & {
  factory: Address;
  stakingToken: Address;
  yieldToken: Address;
  /// Read from the factory by default. It is fixed at 0.002 ETH and forwarded to the treasury.
  creationFee?: bigint;
};

/**
 * Builds the vault deployment.
 *
 * createVault takes two addresses. The name and the symbol are not parameters: the factory derives them from the
 * staking token's own symbol(), so the SDK offers no fields the contract would ignore.
 */
export async function prepareDeployVault(
  client: PublicClient,
  input: DeployVaultInput,
): Promise<PreparedTx> {
  if (input.stakingToken === input.yieldToken) {
    throw new LavSdkError('BAD_INPUT', 'The staking token and the yield token must differ');
  }

  const chainId = requireChainId(client);
  const creationFee =
    input.creationFee ??
    (await client.readContract({
      address: input.factory,
      abi: factoryAbi,
      functionName: 'CREATION_FEE',
      blockNumber: input.blockNumber,
    }));

  return {
    kind: 'deploy',
    chainId,
    to: input.factory,
    data: encodeFunctionData({
      abi: factoryAbi,
      functionName: 'createVault',
      args: [input.stakingToken, input.yieldToken],
    }),
    value: creationFee,
    description: 'Create a vault and pay the creation fee',
    expected: { creationFee },
  };
}

/**
 * The address of the new vault, read from the VaultCreated event of the deployment receipt.
 *
 * The call returns the address, but a return value is not part of a receipt, so a wallet that only reports a
 * transaction hash has to take it from the log. That is what this does, with the factory registry as a fallback
 * for a node that drops logs.
 */
export async function getVaultFromTransaction(
  client: PublicClient,
  input: { factory: Address; receipt: TransactionReceipt },
): Promise<Address> {
  const events = parseEventLogs({
    abi: factoryAbi,
    logs: input.receipt.logs,
    eventName: 'VaultCreated',
  });

  const created = events[0];
  if (created !== undefined) return created.args.vault;

  const total = await client.readContract({
    address: input.factory,
    abi: factoryAbi,
    functionName: 'totalVaults',
    blockNumber: input.receipt.blockNumber,
  });
  if (total === 0n) throw new LavSdkError('NO_VAULT', 'No vault in the receipt and the factory registry is empty');

  return client.readContract({
    address: input.factory,
    abi: factoryAbi,
    functionName: 'allVaults',
    args: [total - 1n],
    blockNumber: input.receipt.blockNumber,
  });
}
