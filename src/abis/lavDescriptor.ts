import { parseAbi } from 'viem';

/**
 * The renderer behind `tokenURI` on a vault, and behind `tokenURI` on a staking receipt.
 *
 * One function only, and the collection is passed explicitly, which is the canonical renderer ABI: selector
 * 0xe9dc6375. Because the collection is an argument, the same renderer can draw any receipt of any collection, and
 * the SDK can read a card without touching the vault at all.
 *
 * There is no constructor and no state. Changing the picture means deploying another renderer and calling
 * `setDescriptor` on the collection: on a vault that selector is 0x01b9a397.
 */
export const descriptorAbi = parseAbi([
  'function tokenURI(address vault, uint256 tokenId) view returns (string)',
]);

export type DescriptorAbi = typeof descriptorAbi;
