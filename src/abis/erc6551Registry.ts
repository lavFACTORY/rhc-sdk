import { parseAbi } from 'viem';

/** ERC-6551 registry, the canonical singleton at 0x000000006551c19487814612e58FE06813775758. */
export const registryAbi = parseAbi([
  'function account(address implementation, bytes32 salt, uint256 chainId, address tokenContract, uint256 tokenId) view returns (address)',
  'function createAccount(address implementation, bytes32 salt, uint256 chainId, address tokenContract, uint256 tokenId) returns (address)',
]);

export type RegistryAbi = typeof registryAbi;
