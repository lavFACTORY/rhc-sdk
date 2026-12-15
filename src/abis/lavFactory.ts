import { parseAbi } from 'viem';

/** LavFactory, transcribed from lavFACTORY-protocol/abi/LavFactory.abi.json. */
export const factoryAbi = parseAbi([
  'function CREATION_FEE() view returns (uint256)',
  'function protocolTreasury() view returns (address)',
  'function erc6551Registry() view returns (address)',
  'function erc6551Implementation() view returns (address)',
  'function totalVaults() view returns (uint256)',
  'function allVaults(uint256 index) view returns (address)',
  'function getVaultsByToken(address token) view returns (address[])',
  'function tokenToVaults(address token, uint256 index) view returns (address)',
  'function isVault(address vault) view returns (bool)',
  'function createVault(address stakingToken, address yieldToken) payable returns (address vaultAddress)',
  'event VaultCreated(address indexed stakingToken, address indexed yieldToken, address vault, address indexed creator, uint256 vaultIndex)',
]);

export type FactoryAbi = typeof factoryAbi;
