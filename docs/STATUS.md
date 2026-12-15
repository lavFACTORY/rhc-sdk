# What is live, what is preview

Written from the contracts and from the chain, not from a roadmap. A claim that is not in this table does not
belong in a page, a deck or a release note.

## Live on Base mainnet

| capability | contract call | evidence |
| --- | --- | --- |
| Stake BNKR and mint a receipt | `deposit(uint256)` | live, receipt #4 holds 40,000 BNKR |
| Read a receipt in one call | `cardOf(uint256)` | live, decoded through the SDK |
| Read the position and the unstake queue | `positionView(uint256)` | live, queue decoded |
| Derive the account of a receipt | `accountFor(uint256)`, registry `account` | live, matches the carrier |
| Draw the card on chain | `tokenURI(address,uint256)` at `0x1Fa4…C874` | live, SVG decoded from base64 |
| Harvest the stream | `claimFor(uint256)` | live, permissionless |
| Start an exit | `account.execute(requestUnstake)` | live, 48 hour cooldown |
| Cancel an exit | `account.execute(cancelUnstake)` | live |
| Withdraw after the cooldown | `account.execute(withdraw)` | live |
| Close and burn | `close(uint256)` | live, pinned by the contract to a zero position |
| Sell the receipt | ERC-721 transfer | the position moves with the token |

Fees on this branch: the receipt takes none. The holder pays gas for their own transactions, which is the standing
rule of the protocol.

## Preview on Robinhood Chain 4663

| capability | state |
| --- | --- |
| Read a vault, a position, a card, an account | works, typed, tested against a live vault |
| Deposit, exit, claim, deploy a vault | works, transactions are built and simulated |
| Owner calls: descriptor, base URI, collection info, palette | works |
| Trading tax routed into a vault | **works for PONS v2** through `LavAdapterPns` or `LavAdapterPnsEth`, release line 1.0.x |
| Triggering the sweep and the pull | **works and is permissionless**: `sweepCurve()` and `pull()` are open calls, the caller pays the gas |
| Autonomous yield with no caller | **never promised**: no protocol-paid keeper exists or will exist |
| PONS v3 launches | **not supported** by the 1.0.x adapters |
| Adapter discovery | **nothing on chain**: no registry, no back-pointer from a vault. The address comes from the project's launch record and `client.adapter.verify` checks it |

What the vault does today, exactly: it credits a body when a tax is routed in with `receiveTaxBody` (or transferred
and later credited with `notifyTaxBody`), and it spreads a yield when someone sends yield tokens with
`distributeYield`, evenly over `STREAM_DURATION`. Every one of those is a transaction somebody signs. Nothing runs
by itself.

With a PONS v2 adapter bound, the routing is real: `sweepCurve()` moves curve fees into the PNS escrow and `pull()`
claims them and splits them between the vault, the team wallet and the treasury. Both calls are permissionless and
paid by whoever makes them, so the sentence that is true is "anyone can trigger it", never "it happens by itself".
The adapter release line is 1.0.x and it targets PONS v2; PONS v3 has no adapter in this line.

## Wording to avoid

* "automatic harvesting", "auto-compounding", "self-sustaining yield"
* "collects creator fees automatically": the sweep and the pull are permissionless calls, not a bot on the payroll
* any projection that assumes a tax stream the vault does not receive, or one built on PONS v3

Wording that is true today: "the receipt stakes BNKR, the position lives in the receipt's own account, the boost
ramps to 2.00x, the exit is a 48 hour cooldown and a close, and the SDK reads and builds all of it."
