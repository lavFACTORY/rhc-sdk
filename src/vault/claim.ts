import { encodeFunctionData, type Address, type PublicClient } from 'viem';
import { erc20Abi } from '../abis/erc20.js';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { requireChainId } from '../internal/client.js';
import { getAccountAddress } from './tba.js';
import { buildExecute } from './execute.js';
import type { PreparedTx, ReadOptions } from '../types.js';

export type ClaimInput = ReadOptions & {
  vault: Address;
  tokenId: bigint;
  /// Wallet that signs.
  account: Address;
  /// signer, the default, pays the signing wallet. account routes the claim through the ERC-6551 account of the
  /// receipt, which pays the account and then needs a second transfer to reach a wallet.
  destination?: 'signer' | 'account';
  /// With destination account, the wallet that receives the yield afterwards. Defaults to the signer.
  sweepTo?: Address;
};

/**
 * Builds a yield claim.
 *
 * claimYield pays msg.sender. The yield sits in the vault, and the ERC-6551 account of the receipt is not a party
 * to it unless it is the caller. So the default path is one direct call from the owner, and the account path is
 * three steps: approve the account for the receipt, execute the claim, then move the yield token out of the
 * account, because an account needs a call of its own to move a token.
 */
export async function prepareClaimYield(
  client: PublicClient,
  input: ClaimInput,
): Promise<PreparedTx[]> {
  const chainId = requireChainId(client);
  const destination = input.destination ?? 'signer';

  const payout = await client.simulateContract({
    account: input.account,
    address: input.vault,
    abi: vaultAbi,
    functionName: 'claimYield',
    args: [input.tokenId],
  }).then((simulation) => simulation.result);

  if (destination === 'signer') {
    return [
      {
        kind: 'claim',
        chainId,
        to: input.vault,
        data: encodeFunctionData({
          abi: vaultAbi,
          functionName: 'claimYield',
          args: [input.tokenId],
        }),
        value: 0n,
        description: 'Claim the yield of the receipt to the signing wallet',
        expected: { payout },
      },
    ];
  }

  const [accountAddress, yieldToken] = await Promise.all([
    getAccountAddress(client, {
      vault: input.vault,
      tokenId: input.tokenId,
      blockNumber: input.blockNumber,
    }),
    client.readContract({
      address: input.vault,
      abi: vaultAbi,
      functionName: 'yieldToken',
      blockNumber: input.blockNumber,
    }),
  ]);

  const sweepTo = input.sweepTo ?? input.account;
  const claimData = encodeFunctionData({
    abi: vaultAbi,
    functionName: 'claimYield',
    args: [input.tokenId],
  });

  const approve: PreparedTx = {
    kind: 'approve',
    chainId,
    to: input.vault,
    data: encodeFunctionData({
      abi: vaultAbi,
      functionName: 'approve',
      args: [accountAddress, input.tokenId],
    }),
    value: 0n,
    description: 'Approve the ERC-6551 account to claim this receipt',
  };

  const claim: PreparedTx = {
    kind: 'tba-execute',
    chainId,
    to: accountAddress,
    data: buildExecute({ to: input.vault, value: 0n, data: claimData }),
    value: 0n,
    description: 'Claim the yield into the ERC-6551 account',
    expected: { payout },
  };

  const sweep: PreparedTx = {
    kind: 'tba-execute',
    chainId,
    to: accountAddress,
    data: buildExecute({
      to: yieldToken,
      value: 0n,
      data: encodeFunctionData({
        abi: erc20Abi,
        functionName: 'transfer',
        args: [sweepTo, payout],
      }),
    }),
    value: 0n,
    description: 'Move the claimed yield from the account to ' + sweepTo,
    expected: { amount: payout },
  };

  return [approve, claim, sweep];
}
