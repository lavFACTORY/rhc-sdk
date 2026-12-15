# Changelog

## 0.1.1

* Patch release for npm registry distribution.

## 0.1.0

* Split by chain into two packages. This one carries Robinhood Chain: LiquidAccountVault and the PONS v2 adapters only.
* Every read resolves one block and pins its calls to it; the header it verifies is the header it reports.
* Errors carry a code: BAD_INPUT, BAD_CARD_URI, SLIPPAGE, NO_ACCOUNT, NO_CHAIN, NO_VAULT, STILL_STAKED, RPC_LAG.
* License MIT for this package. The contracts it reads stay UNLICENSED.
