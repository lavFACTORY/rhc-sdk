import { createPublicClient, http } from 'viem';
import { describe, expect, it } from 'vitest';
import { getCard, getPosition, getVaultStats, robinhood } from '../src/index.js';

const LIVE = process.env['LAV_SMOKE'] === '1';

/**
 * These read the chain, so they are off by default. They prove the method names and the decoders against a vault
 * that is deployed, including the renderer that draws its cards.
 */
const suite = LIVE ? describe : describe.skip;
suite('live vault', () => {
  const client = createPublicClient({ chain: robinhood, transport: http() });
  const vault = '0xe0e818223d267f51b9bb2554358cc0ac053f6a8c' as const;
  const tokenId = 1n;

  it('reads stats', async () => {
    const stats = await getVaultStats(client, { vault });
    expect(stats.params.ragequitBurnBps).toBe(500n);
    expect(stats.params.bpsDenominator).toBe(10_000n);
    expect(stats.nextTokenId).toBeGreaterThan(1n);
  });

  it('reads a position and its exit legs', async () => {
    const position = await getPosition(client, { vault, tokenId });
    expect(position.exit.bodyPayout).toBeLessThanOrEqual(position.exit.grossBody);
    expect(position.exit.burnAmount).toBe((position.currentBody * 500n) / 10_000n);
    expect(position.tba).not.toBe('0x0000000000000000000000000000000000000000');
  });

  it('reads a card through the renderer', async () => {
    const card = await getCard(client, { vault, tokenId });
    expect(card.source).toBe('descriptor');
    expect(card.kind).toBe('vault');
    expect(card.imageMime).toBe('image/svg+xml');
  });
});
