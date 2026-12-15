/**
 * Live smoke read against Robinhood Chain. Reads only, nothing is signed.
 * Run with `npm run smoke`.
 */
import { createPublicClient, http } from 'viem';
import { getCard, getPosition, getVaultStats, robinhood } from '../src/index.js';

const VAULT = '0xe0e818223d267f51b9bb2554358cc0ac053f6a8c' as const;
const TOKEN_ID = 1n;

const client = createPublicClient({ chain: robinhood, transport: http() });

const stats = await getVaultStats(client, { vault: VAULT });
console.log('vault', stats.name, stats.symbol, 'at block', stats.blockNumber.toString());
console.log('body', stats.totalBody.toString(), 'shares', stats.totalShares.toString());
console.log('burn bps', stats.params.ragequitBurnBps.toString());
console.log('stream active', stats.stream.active, 'ends in', stats.stream.endsIn?.toString() ?? 'n/a');

const position = await getPosition(client, { vault: VAULT, tokenId: TOKEN_ID });
console.log('receipt', position.tokenId.toString(), 'body', position.currentBody.toString());
console.log('exit legs', position.exit.bodyPayout.toString(), position.exit.yieldPayout.toString());
console.log('erc6551 account', position.tba);

const card = await getCard(client, { vault: VAULT, tokenId: TOKEN_ID });
console.log('card', card.name, 'kind', card.kind, 'theme', card.typed.theme ?? 'n/a');
console.log('image', card.image.slice(0, 48));
