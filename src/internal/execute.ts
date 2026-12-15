import { encodeFunctionData, type Address, type Hex } from 'viem';
import { accountAbi } from '../abis/erc6551Account.js';

export type ExecuteCall = {
  to: Address;
  value: bigint;
  data: Hex;
};

/// Calldata for ERC6551Account.execute. The account accepts CALL only, so the operation byte is a constant zero
/// and it is not exposed as a parameter.
export function buildExecute(call: ExecuteCall): Hex {
  return encodeFunctionData({
    abi: accountAbi,
    functionName: 'execute',
    args: [call.to, call.value, call.data, 0],
  });
}
