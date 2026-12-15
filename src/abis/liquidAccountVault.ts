import { parseAbi } from 'viem';

/**
 * Request surface of LiquidAccountVault (LAV core r7), transcribed from
 * lavFACTORY-protocol/abi/LiquidAccountVault.abi.json and checked against the live deployment on Robinhood
 * Chain. The names are the on chain names, unchanged: positionOf exists, positionView does not, and the card
 * is tokenURI, not cardOf.
 */
export const vaultAbi = parseAbi([
  // metadata and display
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'function baseURI() view returns (string)',
  'function contractURI() view returns (string)',
  'function contractURIFrozen() view returns (bool)',
  'function descriptor() view returns (address)',
  'function palette() view returns (uint8)',
  'function receiptPalette(uint256 tokenId) view returns (uint8)',

  // ERC-721
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function balanceOf(address owner) view returns (uint256)',
  'function nextTokenId() view returns (uint256)',
  'function approve(address to, uint256 tokenId)',
  'function getApproved(uint256 tokenId) view returns (address)',
  'function setApprovalForAll(address operator, bool approved)',
  'function isApprovedForAll(address owner, address operator) view returns (bool)',
  'function transferFrom(address from, address to, uint256 tokenId)',
  'function safeTransferFrom(address from, address to, uint256 tokenId)',
  'function safeTransferFrom(address from, address to, uint256 tokenId, bytes data)',

  // immutable config
  'function stakingToken() view returns (address)',
  'function yieldToken() view returns (address)',
  'function protocolTreasury() view returns (address)',
  'function creator() view returns (address)',
  'function owner() view returns (address)',
  'function factory() view returns (address)',
  'function yieldScale() view returns (uint256)',
  'function erc6551Registry() view returns (address)',
  'function erc6551Implementation() view returns (address)',

  // accounting
  'function totalBody() view returns (uint256)',
  'function totalShares() view returns (uint256)',
  'function accYieldPerShare() view returns (uint256)',
  'function accountedYieldBalance() view returns (uint256)',
  'function protocolYieldOwed() view returns (uint256)',
  'function rewardRate() view returns (uint256)',
  'function periodFinish() view returns (uint256)',
  'function lastUpdateTime() view returns (uint256)',
  'function currentAccYieldPerShare() view returns (uint256)',
  'function unstreamedYield() view returns (uint256)',
  'function totalBurned() view returns (uint256)',
  'function lockedBurn() view returns (uint256)',
  'function totalTaxReceived() view returns (uint256)',
  'function totalTaxToBody() view returns (uint256)',
  'function totalTaxToProtocol() view returns (uint256)',
  'function totalYieldDistributed() view returns (uint256)',
  'function totalYieldToProtocol() view returns (uint256)',

  // protocol parameters, read rather than hardcoded
  'function RAGEQUIT_BURN_BPS() view returns (uint256)',
  'function TAX_PROTOCOL_SHARE_BPS() view returns (uint256)',
  'function YIELD_PROTOCOL_FEE_BPS() view returns (uint256)',
  'function BPS_DENOMINATOR() view returns (uint256)',
  'function SHARE_OFFSET() view returns (uint256)',
  'function STREAM_DURATION() view returns (uint256)',
  'function ACC_PRECISION() view returns (uint256)',
  'function BURN_ADDRESS() view returns (address)',

  // per receipt views
  'function bodyOf(uint256 tokenId) view returns (uint256)',
  'function pendingYieldOf(uint256 tokenId) view returns (uint256)',
  'function positionOf(uint256 tokenId) view returns (uint256 shares, uint256 currentBody, uint256 claimableYield, uint256 initialDeposit, uint256 depositTimestamp)',
  'function tbaOf(uint256 tokenId) view returns (address)',

  // writes
  'function deposit(uint256 amount) returns (uint256 tokenId)',
  'function depositTo(uint256 amount, address recipient) returns (uint256 tokenId)',
  'function ragequit(uint256 tokenId) returns (uint256 bodyPayout, uint256 yieldPayout)',
  'function claimYield(uint256 tokenId) returns (uint256 payout)',

  // owner, cosmetic only: no pause, no fee control
  'function setDescriptor(address newDescriptor)',
  'function setBaseURI(string newURI)',
  'function setContractURI(string newURI)',
  'function setPalette(uint8 index)',
  'function freezeContractURI()',
  'function transferOwnership(address newOwner)',

  // events worth decoding
  'event Deposited(address indexed recipient, uint256 indexed tokenId, uint256 amount, uint256 shares)',
  'event Ragequitted(uint256 indexed tokenId, address indexed to, uint256 bodyPayout, uint256 burnAmount, uint256 yieldPayout)',
  'event YieldClaimed(uint256 indexed tokenId, address indexed to, uint256 amount)',
  'event YieldPayoutFailed(uint256 indexed tokenId, address indexed to, uint256 amount)',
  'event BurnTransferFailed(uint256 indexed tokenId, uint256 amount)',
  'event TaxBodyReceived(uint256 received, uint256 bodyShare, uint256 protocolShare, uint256 newTotalBody)',
  'event TaxSweptEarly(uint256 projectShare, uint256 protocolFee)',
  'event YieldStreamed(uint256 received, uint256 stakerYield, uint256 protocolFee, uint256 newRate, uint256 newPeriodFinish)',
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
]);

export type VaultAbi = typeof vaultAbi;
