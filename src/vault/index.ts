import type { PublicClient } from 'viem';
import { vaultAbi } from '../abis/liquidAccountVault.js';
import { prepareClaimYield } from './claim.js';
import { getCard } from './card.js';
import { prepareDeployVault, getVaultFromTransaction } from './deploy.js';
import { prepareDeposit } from './deposit.js';
import { getCreationFee, getVaultsByToken, listVaults } from './factory.js';
import { getPosition } from './position.js';
import { prepareRagequit } from './ragequit.js';
import { getVaultStats } from './stats.js';
import { getAccountAddress } from './tba.js';
import { getTokenMeta } from './token.js';
import {
  prepareFreezeContractURI,
  prepareSetBaseURI,
  prepareSetContractURI,
  prepareSetDescriptor,
  prepareSetPalette,
  prepareTransferOwnership,
} from './admin.js';

/// The vault branch, bound to one client. Every method is also exported as a free function.
///
/// Preview, not a shipped yield product. The reads and the prepared transactions are complete, but until the PONS v3
/// adapter exists nothing routes a trading tax into a vault on this chain: a body grows only when someone calls
/// receiveTaxBody with an approval or transfers tokens and calls notifyTaxBody, and a yield is spread only when
/// someone calls distributeYield with the yield tokens. Every one of those is a transaction a person or a keeper
/// signs. Nothing here harvests by itself, and no documentation may claim otherwise.
export function createVaultModule(client: PublicClient) {
  return {
    abi: vaultAbi,
    card: (input: Parameters<typeof getCard>[1]) => getCard(client, input),
    position: (input: Parameters<typeof getPosition>[1]) => getPosition(client, input),
    stats: (input: Parameters<typeof getVaultStats>[1]) => getVaultStats(client, input),
    account: (input: Parameters<typeof getAccountAddress>[1]) => getAccountAddress(client, input),
    listVaults: (input: Parameters<typeof listVaults>[1]) => listVaults(client, input),
    vaultsByToken: (input: Parameters<typeof getVaultsByToken>[1]) => getVaultsByToken(client, input),
    creationFee: (input: Parameters<typeof getCreationFee>[1]) => getCreationFee(client, input),
    tokenMeta: (input: Parameters<typeof getTokenMeta>[1]) => getTokenMeta(client, input),
    prepareDeposit: (input: Parameters<typeof prepareDeposit>[1]) => prepareDeposit(client, input),
    prepareRagequit: (input: Parameters<typeof prepareRagequit>[1]) => prepareRagequit(client, input),
    prepareClaimYield: (input: Parameters<typeof prepareClaimYield>[1]) => prepareClaimYield(client, input),
    prepareDeployVault: (input: Parameters<typeof prepareDeployVault>[1]) => prepareDeployVault(client, input),
    vaultFromTransaction: (input: Parameters<typeof getVaultFromTransaction>[1]) =>
      getVaultFromTransaction(client, input),
    setDescriptor: (input: Parameters<typeof prepareSetDescriptor>[1]) => prepareSetDescriptor(client, input),
    setBaseURI: (input: Parameters<typeof prepareSetBaseURI>[1]) => prepareSetBaseURI(client, input),
    setContractURI: (input: Parameters<typeof prepareSetContractURI>[1]) => prepareSetContractURI(client, input),
    setPalette: (input: Parameters<typeof prepareSetPalette>[1]) => prepareSetPalette(client, input),
    freezeContractURI: (input: Parameters<typeof prepareFreezeContractURI>[1]) =>
      prepareFreezeContractURI(client, input),
    transferOwnership: (input: Parameters<typeof prepareTransferOwnership>[1]) =>
      prepareTransferOwnership(client, input),
  };
}

export type VaultModule = ReturnType<typeof createVaultModule>;
