import type { Address, PublicClient } from 'viem';
import { descriptorAbi } from '../abis/lavDescriptor.js';
import { isDataUri, parseDataUri } from '../internal/dataUri.js';
import { CardFormatError } from '../internal/errors.js';
import { resolveBlock } from '../internal/snapshot.js';
import type { CardAttribute, CardTraits, DescriptorCard, ReadOptions } from '../types.js';

/**
 * Reads a card straight from a renderer.
 *
 * The renderer ABI is the same on both branches, `tokenURI(address,uint256)` = 0xe9dc6375, and the collection is an
 * argument. What differs is the data: the vault renderer publishes Body, Claimable Yield and Shares, while the
 * staking renderer publishes Points, Stream Earned, Points Boost and Share of Stream. So the attribute list is read
 * by name and the shape is reported as `kind`, because a caller who mixes the two would compare a body against a
 * staking principal.
 *
 * Every figure stays a string: the renderer has already formatted it, and the exact wei lives in the collection.
 * The call reverts for a token that does not exist, and the staking renderer also refuses a receipt whose account is
 * the zero address, which is what a burned receipt answers.
 */
export async function readDescriptorCard(
  client: PublicClient,
  input: ReadOptions & { descriptor: Address; collection: Address; tokenId: bigint },
): Promise<DescriptorCard> {
  const blockNumber = await resolveBlock(client, input.blockNumber);

  const uri = await client.readContract({
    address: input.descriptor,
    abi: descriptorAbi,
    functionName: 'tokenURI',
    args: [input.collection, input.tokenId],
    blockNumber,
  });

  if (!isDataUri(uri)) {
    throw new CardFormatError(uri.slice(0, 64), 'renderer returned a plain URI');
  }

  const decoded = parseDataUri(uri);
  if (!decoded.mime.includes('json')) {
    throw new CardFormatError(uri.slice(0, 64), 'renderer returned ' + decoded.mime);
  }

  let json: Record<string, unknown>;
  try {
    json = JSON.parse(decoded.body) as Record<string, unknown>;
  } catch {
    throw new CardFormatError(uri.slice(0, 64), 'payload is not JSON');
  }

  const attributes = toAttributes(json['attributes']);
  const image = typeof json['image'] === 'string' ? json['image'] : '';
  const typed = typedTraits(attributes);

  return {
    descriptor: input.descriptor,
    collection: input.collection,
    tokenId: input.tokenId,
    blockNumber,
    kind: typed.kind,
    uri,
    name: typeof json['name'] === 'string' ? json['name'] : '',
    description: typeof json['description'] === 'string' ? json['description'] : '',
    image,
    imageMime: mimeOf(image),
    svg: svgOf(image),
    attributes,
    traits: traitsOf(attributes),
    typed,
  };
}

export type TypedTraits = CardTraits & { kind: 'vault' | 'stake-receipt' | 'unknown' };

/**
 * Decodes the traits both renderers publish, by name. Fields that belong to the other branch stay null, so a caller
 * can check `kind` once and then read the fields it needs without a second shape check.
 *
 * Nothing here is indexed by position: the vault renderer and the staking renderer share four trait names and differ
 * in the rest, and a renderer generation can add a trait without breaking this.
 */
export function typedTraits(attributes: CardAttribute[]): TypedTraits {
  const get = (trait: string): string | null => {
    const found = attributes.find((attribute) => attribute.trait_type === trait);
    return found === undefined ? null : found.value;
  };

  const theme = get('Theme');
  const deposited = get('Deposited');
  const staked = get('Staked');

  const kind: TypedTraits['kind'] =
    get('Body') !== null || get('Claimable Yield') !== null
      ? 'vault'
      : get('Stream Earned') !== null || get('Points Boost') !== null
        ? 'stake-receipt'
        : 'unknown';

  return {
    kind,
    stakingToken: get('Staking Token'),
    yieldToken: get('Yield Token'),
    principal: get('Principal'),
    body: get('Body'),
    claimableYield: get('Claimable Yield'),
    shares: get('Shares'),
    // The vault renderer has two themes. The staking renderer has one art, Gold, and says so in the same trait.
    theme: theme === 'Lavender' ? 'Lavender' : theme === 'Gold' ? 'Gold' : null,
    tba: get('TBA'),
    depositedAt: deposited !== null && /^[0-9]+$/.test(deposited) ? BigInt(deposited) : null,
    points: get('Points'),
    streamEarned: get('Stream Earned'),
    pointsBoost: get('Points Boost'),
    shareOfStream: get('Share of Stream'),
    stakedAt: staked !== null && /^[0-9]+$/.test(staked) ? BigInt(staked) : null,
  };
}

function toAttributes(value: unknown): CardAttribute[] {
  if (!Array.isArray(value)) return [];
  const out: CardAttribute[] = [];
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue;
    const record = entry as Record<string, unknown>;
    const traitType = record['trait_type'];
    if (typeof traitType !== 'string') continue;
    const raw = record['value'];
    out.push({
      trait_type: traitType,
      value: raw === null || raw === undefined ? '' : String(raw),
    });
  }
  return out;
}

function traitsOf(attributes: CardAttribute[]): Record<string, string> {
  const traits: Record<string, string> = {};
  for (const attribute of attributes) traits[attribute.trait_type] = attribute.value;
  return traits;
}

function mimeOf(image: string): string | null {
  if (image === '') return null;
  if (!isDataUri(image)) return 'external';
  const comma = image.indexOf(',');
  if (comma < 0) return null;
  const meta = image.slice(5, comma).split(';');
  return meta[0] === undefined || meta[0] === '' ? null : meta[0];
}

/// The SVG as text, so a caller can mount it without decoding a data URI again. Null when the image is not an inline
/// SVG. The vault renderer draws a 680x590 canvas, the staking renderer a 700x700 one with the same 680x590 card
/// inside it, so a caller that sizes by viewBox has to read it from here rather than assume a number.
function svgOf(image: string): string | null {
  if (!isDataUri(image)) return null;
  const parsed = parseDataUri(image);
  return parsed.mime.includes('svg') ? parsed.body : null;
}
