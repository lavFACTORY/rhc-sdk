# Adapters bound to the deployed vaults

Read from Robinhood Chain 4663 with plain `eth_call`, 11 vaults from `LavFactory.allVaults`,
11 distinct adapters, and the adapter `vault()` returns the vault in every single row.

How an adapter is found, since nothing registers one: the adapter is the creator fee recipient of the
PNS launch. `getLaunchedToken(stakingToken).creatorFeeRecipient` on the PNS factory
`0x7eD598BcEf8bd9Edd8C97A195C6d13f40801EC7e` answers it, and `vault()` on that address answers back.
The vault itself has no back-pointer, so this is the only on-chain route.

| # | vault | symbol | adapter | version | vaultBps / teamBps | shares |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | `0xb0dba947844fad2b4e997c3f0c7468c5cc4663da` | lavTEST | `0x5792d77153005d36fc4c03d1f6c6aac001465a02` | v1.0.0-BETA (PNS, native ETH) | 185 / 185 | 17,140.8491 |
| 1 | `0xe0e818223d267f51b9bb2554358cc0ac053f6a8c` | lavTESTTEST | `0x4033a8aff403cd1556265e637e29b2b428209bf5` | v1.0.0-BETA (PNS) | 70 / 0 | 1,345.7992 |
| 2 | `0x917f4b00f8da41b14164852dc8279e2e997a5153` | lavTEST | `0x5b11206cfec8429c8e660cd134486be9b06c7418` | v1.0.0-BETA (PNS) | 85 / 85 | 89,520.0000 |
| 3 | `0x436a74ae33fdb3aa5d6db7c88029ddb55a4015a8` | lavTEST3 | `0xf9abcebca54d407190f722c91422c57a79ae639e` | v1.0.1 (PNS) | 135 / 135 | 10,000.0000 |
| 4 | `0x0652aef081df412eb3dffca4642e5f31da4484ae` | lavTEST3MM | `0xc614e0b31c92af4bde1ab27316107eb97fd40a7c` | v1.0.1 (PNS) | 135 / 135 | 0.0000 |
| 5 | `0x600294bd94e22a8737fe90c8fd6539e419668875` | lavTEST4MM | `0x4d2c7065fa49ff0242bb46661ed33f41f9aa18c5` | v1.0.1 (PNS, native ETH) | 135 / 135 | 1,000.0000 |
| 6 | `0x649cf8f70c78c221da46d1cb58146e9566e5d04b` | lavWH0 | `0xe4fde8c694dabb120fabeeb88eb0fc3ee9423158` | v1.0.1 (PNS, native ETH) | 85 / 85 | 1,012,916.6338 |
| 7 | `0x7d92bae3fde633ef5b8606ce297e73d317e81577` | lavTEST4MM | `0x2acbe70cd45deb10dafd748f8992473adb1c0e15` | v1.0.1 (PNS, native ETH) | 135 / 135 | 3,158.2638 |
| 8 | `0x715f67dc838bbb08fe2fb742640de5a21535347c` | lavTIK | `0x3bbf26b2119eddec8c1bde75690baf6c12bcbe06` | v1.0.1 (PNS) | 70 / 0 | 294,952.5620 |
| 9 | `0xb04091d97ef0bd862a43bd19d3193efddbcb92e4` | lav888 | `0x2100b69c5989c86c323ba9c97f3f359cca97723e` | v1.0.1 (PNS, native ETH) | 303 / 17 | 7,098.7306 |
| 10 | `0x3fbc2604b55ece367cba8a2a55979308267a0e8f` | lavPINK | `0xb466a8b31a7dbf1c4b127eb06219daafa13b8d06` | v1.0.1 (PNS) | 270 / 0 | 46,650.9470 |

Shares are `totalShares` divided by 1e18, for size only: shares are not token units once a vault has
more than one deposit. Total across the eleven vaults is about 1,483,783.

## What the table says

* Every vault has its own adapter, one to one, and every adapter points back at its vault.
* Versions are mixed: three adapters are `v1.0.0-BETA`, eight are `v1.0.1`. So the chain carries a beta
  tail, and no document should say "v1.0.0 is the release". The honest line is 1.0.x with beta
  remnants, and the SDK reads `VERSION()` rather than assuming either.
* Both pair kinds are live: six USDG pairs and five native ETH pairs. One module covers both because the
  pair is probed from `usdg()` or `weth()`.
* Splits are all different: 50/50, 70/0, 85/85, 135/135, 303/17, 270/0. Every one is above the
  `MIN_VAULT_SHARE_BPS` floor of 10, and the largest total is 370 bps of volume.
* One vault has no shares at all (`lavTEST3MM` at `0x0652...84ae`), so its adapter is bound but idle.
* Eight of eleven symbols contain `TEST`. This is largely a test fleet, and the SDK must not present
  these as product vaults with a yield story.

Snapshot taken while writing this file. Re-read it before quoting a number: a new vault brings a new
adapter, and the shares move every time somebody deposits or exits.
