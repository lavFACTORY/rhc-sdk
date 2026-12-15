import type { Address, PublicClient } from 'viem';
import { descriptorAbi } from '../abis/lavDescriptor.js';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { isDataUri } from '../internal/dataUri.js';
import { resolveBlock } from '../internal/snapshot.js';
import { readDescriptorCard } from '../descriptor/card.js';
import type { Card, ReadOptions } from '../types.js';

const ZERO_ADDRESS: Address = '0x0000000000000000000000000000000000000000';

/**
 * Reads a receipt card of a vault.
 *
 * The vault's tokenURI is not a plain ERC-721 passthrough: it asks the bound renderer through
 * `tokenURI(address,uint256)` and falls back to `baseURI` plus the token id when no renderer is bound. This reads
 * the renderer directly when there is one, because the renderer takes the collection as an argument anyway, and it
 * falls back to the vault door when there is not.
 *
 * Two reads belong to the card even though the renderer does not publish them: the descriptor address, so a caller
 * can tell which generation drew the picture, and `receiptPalette(tokenId)`, the art number stamped at mint. The
 * renderer maps art 7 to Lavender and everything else to Gold, so the theme follows that same rule when the
 * attribute is absent.
 *
 * The call reverts for a receipt that does not exist, because the vault requires the token to be minted and not
 * burned.
 */
export async function getCard(
  client: PublicClient,
  input: ReadOptions & { vault: Address; tokenId: bigint },
): Promise<Card> {
  const blockNumber = await resolveBlock(client, input.blockNumber);

  const [owner, descriptor, palette] = await Promise.all([
    client.readContract({
      address: input.vault,
      abi: vaultAbi,
      functionName: 'ownerOf',
      args: [input.tokenId],
      blockNumber,
    }),
    client.readContract({
      address: input.vault,
      abi: vaultAbi,
      functionName: 'descriptor',
      blockNumber,
    }),
    client.readContract({
      address: input.vault,
      abi: vaultAbi,
      functionName: 'receiptPalette',
      args: [input.tokenId],
      blockNumber,
    }),
  ]);

  const theme = palette === 7 ? 'Lavender' : 'Gold';

  if (descriptor !== ZERO_ADDRESS) {
    const card = await readDescriptorCard(client, {
      descriptor,
      collection: input.vault,
      tokenId: input.tokenId,
      blockNumber,
    });

    return {
      ...card,
      vault: input.vault,
      owner,
      source: 'descriptor',
      palette,
      typed: { ...card.typed, theme: card.typed.theme ?? theme },
    };
  }

  const uri = await client.readContract({
    address: input.vault,
    abi: vaultAbi,
    functionName: 'tokenURI',
    args: [input.tokenId],
    blockNumber,
  });

  return {
    descriptor: ZERO_ADDRESS,
    collection: input.vault,
    vault: input.vault,
    tokenId: input.tokenId,
    owner,
    blockNumber,
    kind: 'vault',
    uri,
    name: '',
    description: '',
    image: '',
    imageMime: null,
    svg: null,
    attributes: [],
    traits: {},
    typed: {
      stakingToken: null,
      yieldToken: null,
      principal: null,
      body: null,
      claimableYield: null,
      shares: null,
      theme,
      tba: null,
      depositedAt: null,
      points: null,
      streamEarned: null,
      pointsBoost: null,
      shareOfStream: null,
      stakedAt: null,
    },
    source: 'baseURI',
    palette,
  };
}
