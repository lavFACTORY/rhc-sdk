import { parseAbi } from 'viem';

/**
 * lavADAPTER v1.0.x, both variants: `LavAdapterPns` for a PONS v2 launch paired with an ERC-20 quote token
 * (USDG) and `LavAdapterPnsEth` for one paired with native ETH, which wraps it into WETH.
 *
 * The two share almost every getter and every entry point. What differs is the pair: the ERC-20 variant answers
 * `usdg()`, the native one answers `weth()` and accepts ETH through `receive()`. `getAdapterState` probes both
 * and reports which one answered, so one module covers both.
 *
 * Transcribed from lavFACTORY-protocol packs `LavAdapterPns_standard_input_v0.5.json` and
 * `LavAdapterPnsEth_standard_input_v0.5.json`. Nothing here is a new claim about the deployment: the SDK reads
 * `VERSION()` from whatever adapter it is handed.
 */
export const adapterAbi = parseAbi([
  // identity and limits
  'function VERSION() view returns (string)',
  'function MIN_VAULT_SHARE_BPS() view returns (uint16)',
  'function PROTOCOL_SHARE_BPS() view returns (uint16)',
  'function MIN_PULL_INTERVAL_FLOOR() view returns (uint256)',
  'function SWEEP_MIN_GAS() view returns (uint256)',
  'function escrow() view returns (address)',
  'function pnsFactory() view returns (address)',
  'function lavFactory() view returns (address)',
  'function usdg() view returns (address)',
  'function weth() view returns (address)',
  'function deployer() view returns (address)',
  'function maxPullPerCall() view returns (uint256)',
  'function minPullInterval() view returns (uint256)',

  // binding
  'function pnsToken() view returns (address)',
  'function vault() view returns (address)',
  'function vaultBps() view returns (uint16)',
  'function teamBps() view returns (uint16)',
  'function bound() view returns (bool)',
  'function protocolTreasury() view returns (address)',
  'function bindVault(address _vault, address token, address _teamWallet, uint16 vaultShareBps_)',

  // team wallet, two steps
  'function teamWallet() view returns (address)',
  'function pendingTeamWallet() view returns (address)',
  'function transferTeamWallet(address next)',
  'function acceptTeamWallet()',

  // balances and schedule
  'function vaultOwed() view returns (uint256)',
  'function teamOwed() view returns (uint256)',
  'function treasuryOwed() view returns (uint256)',
  'function lastPull() view returns (uint256)',

  // permissionless work
  'function pull() returns (uint256 total)',
  'function sweepCurve() returns (bool ok)',
  'function claimVaultOwed()',
  'function claimTeamOwed()',
  'function claimTreasuryOwed()',

  // events
  'event Bound(address indexed vault, address indexed token, uint16 vaultBps, uint16 teamBps)',
  'event Pulled(uint256 total, uint256 toVault, uint256 toTeam, uint256 toTreasury)',
  'event CurveSweep(address indexed curve, bool ok)',
  'event VaultOwedAccrued(uint256 amount)',
  'event TeamOwedAccrued(uint256 amount)',
  'event TreasuryOwedAccrued(uint256 amount)',
  'event VaultOwedPaid(uint256 amount)',
  'event TeamOwedPaid(uint256 amount)',
  'event TreasuryOwedPaid(uint256 amount)',
  'event TeamWalletProposed(address indexed proposed)',
  'event TeamWalletChanged(address indexed newWallet)',
]);

export type AdapterAbi = typeof adapterAbi;
