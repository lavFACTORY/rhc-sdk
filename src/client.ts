import { createPublicClient, http, type Chain, type PublicClient, type Transport } from 'viem';
import { createAdaptersModule, type AdaptersModule } from './adapters/index.js';
import { createDescriptorModule, type DescriptorModule } from './descriptor/index.js';
import { createVaultModule, type VaultModule } from './vault/index.js';

export type VaultsClientConfig =
  | { publicClient: PublicClient }
  | { chain: Chain; transport?: Transport };

export type VaultsClient = {
  publicClient: PublicClient;
  /// LiquidAccountVault: card, position, stats, account, deposit, ragequit, claim, deploy, owner calls.
  vault: VaultModule;
  /// PONS v2 adapters: `pns` pays in USDG, `pnsEth` wraps into WETH and pays in WETH.
  adapters: AdaptersModule;
  /// The renderer, which takes the collection as an argument.
  descriptor: DescriptorModule;
};

/**
 * The Robinhood Chain client: the vault control surface, the PONS v2 adapters and the renderer.
 *
 * A vault accrues only what reaches it. With a PONS v2 adapter bound, a pull routes the routed share in; without
 * one, or for a PONS v3 launch, nothing arrives by itself. The pull and the sweep are permissionless, not a bot on
 * a payroll, and this package never assumes one exists.
 */
export function createVaultsClient(config: VaultsClientConfig): VaultsClient {
  const publicClient =
    'publicClient' in config
      ? config.publicClient
      : createPublicClient({ chain: config.chain, transport: config.transport ?? http() });

  return {
    publicClient,
    vault: createVaultModule(publicClient),
    adapters: createAdaptersModule(publicClient),
    descriptor: createDescriptorModule(publicClient),
  };
}
