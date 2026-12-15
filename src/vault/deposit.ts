import { encodeFunctionData, type Address, type PublicClient } from 'viem';
import { erc20Abi } from '../abis/erc20.js';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { requireChainId } from '../internal/client.js';
import { LavSdkError } from '../internal/errors.js';
import { resolveBlock } from '../internal/snapshot.js';
import type { PreparedTx, ReadOptions } from '../types.js';

export type DepositInput = ReadOptions & {
  vault: Address;
  /// Wallet that pays. It signs both the approve and the deposit.
  account: Address;
  /// Raw units of the staking token, not a decimal string. Use parseUnits with the token's decimals.
  amount: bigint;
  /// Receipt owner. Defaults to the paying account.
  recipient?: Address;
  /// Ask for this allowance instead of the exact amount. Exact by default: an unlimited approval to a vault is a
  /// standing permission nobody needs.
  approveAmount?: bigint;
};

/**
 * Builds the transactions a deposit needs: an approve when the allowance is short, then depositTo.
 *
 * depositTo pulls the token with transferFrom, measures what actually arrived and mints the receipt to the
 * recipient, so a token that charges a fee on transfer mints a smaller position instead of breaking the call.
 */
export async function prepareDeposit(
  client: PublicClient,
  input: DepositInput,
): Promise<PreparedTx[]> {
  if (input.amount <= 0n) throw new LavSdkError('BAD_INPUT', 'Deposit amount must be greater than zero');

  const chainId = requireChainId(client);
  const blockNumber = await resolveBlock(client, input.blockNumber);

  const stakingToken = await client.readContract({
    address: input.vault,
    abi: vaultAbi,
    functionName: 'stakingToken',
    blockNumber,
  });
  const allowance = await client.readContract({
    address: stakingToken,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [input.account, input.vault],
    blockNumber,
  });

  const recipient = input.recipient ?? input.account;
  const transactions: PreparedTx[] = [];

  if (allowance < input.amount) {
    transactions.push({
      kind: 'approve',
      chainId,
      to: stakingToken,
      data: encodeFunctionData({
        abi: erc20Abi,
        functionName: 'approve',
        args: [input.vault, input.approveAmount ?? input.amount],
      }),
      value: 0n,
      description: 'Approve the vault to pull the staking token',
    });
  }

  transactions.push({
    kind: 'deposit',
    chainId,
    to: input.vault,
    data: encodeFunctionData({
      abi: vaultAbi,
      functionName: 'depositTo',
      args: [input.amount, recipient],
    }),
    value: 0n,
    description: 'Deposit and mint a receipt to ' + recipient,
    expected: { amount: input.amount },
  });

  return transactions;
}
