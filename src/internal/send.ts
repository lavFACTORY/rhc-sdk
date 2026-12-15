import type { Hex, WalletClient } from 'viem';
import { LavSdkError } from './errors.js';
import type { PreparedTx } from '../types.js';

/// Sends a prepared transaction. The user still signs it in the wallet; nothing here holds a key.
export function sendPrepared(walletClient: WalletClient, transaction: PreparedTx): Promise<Hex> {
  const account = walletClient.account;
  if (!account) throw new LavSdkError('NO_ACCOUNT', 'WalletClient has no account attached');

  return walletClient.sendTransaction({
    account,
    chain: walletClient.chain,
    to: transaction.to,
    data: transaction.data,
    value: transaction.value,
  });
}
