import type { Address, Hex } from 'viem';

/// Every read accepts a block number so one call chain describes one moment. The helpers resolve it once.
export type ReadOptions = { blockNumber?: bigint };

export type CardAttribute = { trait_type: string; value: string };

/// What the renderer publishes, decoded by name. Figures stay strings: they are already formatted for display, and
/// the exact wei behind them lives in the vault, not on the card.
export type CardTraits = {
  stakingToken: string | null;
  yieldToken: string | null;
  principal: string | null;
  body: string | null;
  claimableYield: string | null;
  shares: string | null;
  /// Gold is art 0 and the default, Lavender is art 7. The first edition froze 1 to 6, and any other number
  /// renders as Gold.
  theme: 'Gold' | 'Lavender' | null;
  /// The ERC-6551 account, checksummed, or the literal string none when the renderer saw the zero address.
  tba: string | null;
  /// Unix seconds from the Deposited trait.
  depositedAt: bigint | null;
  /// Staking renderer only: the points balance at the moment of the read.
  points: string | null;
  /// Staking renderer only, already prefixed with a plus and a symbol: "+126.880000 BNKR".
  streamEarned: string | null;
  /// Staking renderer only, as the card writes it: "1.49x".
  pointsBoost: string | null;
  /// Staking renderer only: this receipt's share of the stream.
  shareOfStream: string | null;
  /// Staking renderer only, unix seconds from the Staked trait.
  stakedAt: bigint | null;
};

/// Which renderer answered. The ABI is the same on both branches, the trait list is not.
export type CardKind = 'vault' | 'stake-receipt' | 'unknown';

/// A card read straight from the renderer, without a vault in between.
export type DescriptorCard = {
  descriptor: Address;
  /// The collection the renderer was asked about: a vault, or a staking receipt.
  collection: Address;
  tokenId: bigint;
  blockNumber: bigint;
  /// The shape of the trait list, so a caller never compares a vault body against a staking principal.
  kind: CardKind;
  uri: string;
  name: string;
  description: string;
  /// data URI of the art, as the renderer wrote it.
  image: string;
  imageMime: string | null;
  /// The same art decoded to text, so a renderer can mount it without touching the data URI again.
  svg: string | null;
  attributes: CardAttribute[];
  traits: Record<string, string>;
  typed: CardTraits;
};

/// A receipt card of a vault, with the renderer and the art palette that produced it.
export type Card = DescriptorCard & {
  vault: Address;
  owner: Address;
  /// Which door answered: the renderer behind tokenURI, or the vault's own baseURI fallback.
  source: 'descriptor' | 'baseURI';
  /// The palette stamped on the receipt at mint, read from receiptPalette(tokenId). 0 is the canonical Gold.
  palette: number;
};

/// A position as the chain reports it, plus the exit arithmetic the vault does not expose as a getter.
export type Position = {
  vault: Address;
  tokenId: bigint;
  blockNumber: bigint;
  owner: Address;
  /// ERC-6551 account of the receipt, deterministic per chain, vault and token id.
  tba: Address;
  shares: bigint;
  currentBody: bigint;
  claimableYield: bigint;
  initialDeposit: bigint;
  depositTimestamp: bigint;
  pendingYield: bigint;
  /// totalBody scaled by 1e18 divided by totalShares, null while the vault holds no shares.
  bodyPerShare: bigint | null;
  exit: {
    grossBody: bigint;
    burnAmount: bigint;
    bodyPayout: bigint;
    yieldPayout: bigint;
    burnBps: bigint;
    bpsDenominator: bigint;
  };
  tokens: {
    staking: Address;
    yield: Address;
    yieldScale: bigint;
    name: string;
    symbol: string;
  };
};

export type VaultStats = {
  vault: Address;
  blockNumber: bigint;
  blockTimestamp: bigint;
  name: string;
  symbol: string;
  stakingToken: Address;
  yieldToken: Address;
  creator: Address;
  owner: Address;
  descriptor: Address;
  protocolTreasury: Address;
  factory: Address;
  erc6551Registry: Address;
  erc6551Implementation: Address;
  totalBody: bigint;
  totalShares: bigint;
  nextTokenId: bigint;
  bodyPerShare: bigint | null;
  accYieldPerShare: bigint;
  currentAccYieldPerShare: bigint;
  accountedYieldBalance: bigint;
  protocolYieldOwed: bigint;
  stream: {
    rewardRate: bigint;
    periodFinish: bigint;
    lastUpdateTime: bigint;
    unstreamedYield: bigint;
    streamDuration: bigint;
    /// True while the 24 hour stream still has yield to release.
    active: boolean;
    /// Seconds until the stream ends, null when it is not running.
    endsIn: bigint | null;
  };
  params: {
    ragequitBurnBps: bigint;
    taxProtocolShareBps: bigint;
    yieldProtocolFeeBps: bigint;
    bpsDenominator: bigint;
    shareOffset: bigint;
    yieldScale: bigint;
  };
  totals: {
    totalBurned: bigint;
    lockedBurn: bigint;
    totalTaxReceived: bigint;
    totalTaxToBody: bigint;
    totalTaxToProtocol: bigint;
    totalYieldDistributed: bigint;
    totalYieldToProtocol: bigint;
  };
};

export type TxKind =
  | 'approve'
  | 'deposit'
  | 'ragequit'
  | 'claim'
  | 'deploy'
  | 'tba-execute'
  | 'admin'
  | 'close'
  | 'adapter-pull'
  | 'adapter-sweep'
  | 'adapter-claim'
  | 'adapter-bind'
  | 'adapter-team';

/// A transaction the caller sends through its own wallet client. Plain data on purpose, so the same object
/// feeds a browser wallet, a local account or a server side preparer.
export type PreparedTx = {
  kind: TxKind;
  chainId: number;
  to: Address;
  data: Hex;
  value: bigint;
  description: string;
  /// Numbers the simulation returned, when the call has measurable output.
  expected?: Record<string, bigint>;
};

export type TokenMeta = {
  address: Address;
  name: string;
  symbol: string;
  decimals: number;
};
