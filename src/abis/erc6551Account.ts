import { parseAbi } from 'viem';

/**
 * ERC-6551 account, the implementation every vault points at. execute accepts CALL only, and the signer must be
 * the current owner of the receipt, so an account call is a transaction the receipt owner signs.
 */
export const accountAbi = parseAbi([
  'function execute(address to, uint256 value, bytes data, uint8 operation) payable returns (bytes)',
  'function owner() view returns (address)',
  'function state() view returns (uint256)',
  'function token() view returns (uint256 chainId, address tokenContract, uint256 tokenId)',
  'function isValidSigner(address signer, bytes context) view returns (bytes4)',
]);

export type AccountAbi = typeof accountAbi;
