# @lavfactory/rhc-sdk

Typed TypeScript client for **LiquidAccountVault** and the **PONS v2 adapters** on Robinhood Chain, 4663. It reads a
vault, a position and a card straight from the chain, and it builds the transactions for a deposit, an exit, a claim,
a vault deployment, a binding and a pull.

Robinhood Chain only. The Base staking receipt lives in a separate package, `@lavfactory/base-sdk`.

## Install

```
npm install @lavfactory/rhc-sdk viem
```

## Quick start

```ts
import { createVaultsClient, robinhood } from '@lavfactory/rhc-sdk';

const client = createVaultsClient({ chain: robinhood });
const vault = '0xe0e818223d267f51b9bb2554358cc0ac053f6a8c';

const stats = await client.vault.stats({ vault });
const position = await client.vault.position({ vault, tokenId: 1n });

console.log(stats.totalBody, position.exit.bodyPayout);
```

`createVaultsClient` also accepts `{ publicClient }`. Every method is exported as a free function too.

## The vault

| method | contract call | notes |
| --- | --- | --- |
| `card` | `tokenURI` | asks the renderer, falls back to `baseURI` |
| `position` | `positionOf`, `pendingYieldOf`, `tbaOf` | exit legs computed from `RAGEQUIT_BURN_BPS`, same block |
| `stats` | body, shares, the stream, the fee constants | one pinned block |
| `account` | `tbaOf`, then `registry.account` | the registry answers, no create2 re-implemented |
| `listVaults` | `totalVaults`, `allVaults` | `isVault` means created by the factory, not reviewed |
| `prepareDeposit` | `approve`, then `depositTo` | approval is exact by default |
| `prepareRagequit` | `ragequit(tokenId)` | no `minOut` exists, floors are checked on a simulation |
| `prepareClaimYield` | `claimYield(tokenId)` | pays `msg.sender`, the yield sits in the vault |
| `prepareDeployVault` | `createVault(stakingToken, yieldToken)` | payable, exactly `CREATION_FEE`, name and symbol derived |

`ragequit` takes the token id and nothing else. The split is on chain: 95 percent of the pro rata body to the holder,
5 percent to the burn address, the whole claimable yield back. The SDK simulates first and refuses to build when the
simulated legs fall under `minBodyOut` or `minYieldOut`. The simulation also catches the quiet case: a yield token
that refuses the transfer makes `ragequit` emit `YieldPayoutFailed` and return a zero yield leg instead of reverting.

## The adapters

Two modules, one per pair, because they are two contracts with two payout tokens:

| module | pair | pays in | binding rule |
| --- | --- | --- | --- |
| `client.adapters.pns` | PONS v2 launch paired with an ERC-20 quote token | USDG | pair and vault yield token must both be the quote token |
| `client.adapters.pnsEth` | PONS v2 launch paired with native ETH | WETH | pair must be the zero address, vault yield token must be WETH |

Seven calls each: `getState`, `preparePull`, `prepareSweepCurve`, `prepareBindVault`, `prepareClaimVaultOwed`,
`prepareClaimTeamOwed`, `prepareClaimTreasuryOwed`.

The native module encodes what the contract does: the adapter accepts ETH through `receive()` and wraps all of it
with `weth.deposit()` inside `pull()`, every payout leaves as WETH, and `getState` reports the unwrapped native
balance next to the payment token. `preparePull` carries `value: 0`, because the ETH it wraps comes from the escrow,
not from the caller.

`prepareSweepCurve` reads the launch record and the curve before building anything: `sweepCurve()` answers `false`
when there is no curve or the curve has graduated, so a transaction there would be wasted. `SWEEP_MIN_GAS` comes back
as `gasFloor` and belongs in the gas limit.

### Finding adapters

```ts
const { rows, matched, withoutAdapter } = await client.adapters.discover();
const verdict = await client.adapters.verify({ adapter, vault });
```

`discover` walks `LavFactory.allVaults` -> each vault's `stakingToken` -> the PNS launch record ->
`creatorFeeRecipient`, which is the adapter -> the adapter's own `vault()`, which has to point back. There is no
registry of adapters anywhere on chain, so an address always comes from the project's launch record and `verify`
checks the claim.

## What this SDK does not promise

* **No autonomous yield, and no protocol-paid keeper.** A vault allocates only what reaches it: a tax routed in by an
  adapter through `receiveTaxBody`, a plain transfer credited by `notifyTaxBody`, or `distributeYield` from whoever
  holds the yield tokens. With a PONS v2 adapter bound, revenue does arrive, but because somebody called
  `sweepCurve()` and `pull()`. Those calls are permissionless, not automatic.
* **No PONS v3.** The adapter line is 1.0.x and it targets PONS v2 launches. The chain carries both generations:
  of the eleven bound adapters, three answer `v1.0.0-BETA` and eight answer `v1.0.1`, so the SDK reads `VERSION()`
  rather than assuming a label.
* **No cooldown, no close.** A vault exits through `ragequit`, always available, or by transferring the receipt.

## Numbers stay raw

Amounts are `bigint` in the units of their token. Card figures arrive as formatted strings and stay strings.

## Errors

Everything raised on purpose extends `LavSdkError` and carries a `code`: `BAD_INPUT`, `BAD_CARD_URI`, `SLIPPAGE`,
`NO_ACCOUNT`, `NO_CHAIN`, `NO_VAULT`, `STILL_STAKED`, `RPC_LAG`.

## Addresses

| what | where |
| --- | --- |
| LavFactory | `0x262d4d478eFe72Eb1731310a4f7A252644aA4B5F` |
| protocol treasury | `0xeDbc87E40491b9edF65940acF63A5c0E81d8a4f1` |
| ERC-6551 registry | `0x000000006551c19487814612e58FE06813775758` |
| account logic | `0xC55D74fba44eb126ef5F6FbCcb93e443d4f40902` |
| PNS factory | `0x7eD598BcEf8bd9Edd8C97A195C6d13f40801EC7e` |
| PNS fee escrow | `0xd3AFEB2a57f70eF218Aa82451c51B2fb0416Ac9e` |
| vault renderer v3 | `0x061Fa7d89728C36b1B0f1928e1F8Eb6cd88A1F68` |
| vault renderer, first edition | `0x4d57EEA66b9408887631245656d978023b2aF11A` |
| lavADAPTER | no single address, created per project by the launch page |

All on Robinhood Chain, 4663.

## Scripts

```
npm run typecheck
npm test                 # data URI parser, block resolver, adapter discovery
LAV_SMOKE=1 npm test      # plus the live reads on Robinhood Chain
npm run smoke             # the live reads as a script
```

## Licensing

The SDK is MIT. The contracts it reads are not: `LiquidAccountVault`, `LavFactory` and both adapters are UNLICENSED
in their own repositories, and the renderers are UNLICENSED with all rights reserved.

## Status

Version 0.1.0. Author: lavFACTORY.
