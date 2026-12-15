import type { PublicClient } from 'viem';
import { createPnsEthModule } from './pnsEth.js';
import { createPnsModule } from './pns.js';
import { getVaultsWithAdapters } from './discovery.js';
import { verifyAdapterBinding } from './verify.js';

/**
 * The two adapter branches, side by side and never merged: a USDG adapter pays in USDG, a native ETH adapter
 * wraps into WETH and pays in WETH, and the binding rules differ. `discover` and `verify` sit here because they
 * are about a fleet, not about one pair.
 */
export function createAdaptersModule(client: PublicClient) {
  return {
    pns: createPnsModule(client),
    pnsEth: createPnsEthModule(client),
    discover: (input?: Parameters<typeof getVaultsWithAdapters>[1]) => getVaultsWithAdapters(client, input),
    verify: (input: Parameters<typeof verifyAdapterBinding>[1]) => verifyAdapterBinding(client, input),
  };
}

export type AdaptersModule = ReturnType<typeof createAdaptersModule>;

export { createPnsModule, type PnsModule } from './pns.js';
export { createPnsEthModule, type PnsEthModule } from './pnsEth.js';
export {
  readAdapterState,
  type AdapterState,
  type AdapterVariant,
  type BindVaultInput,
  type PullInput,
  type OwedLeg,
} from './shared.js';
export { getVaultsWithAdapters, type VaultAdapter, type VaultsWithAdapters } from './discovery.js';
export { verifyAdapterBinding, type BindingVerdict } from './verify.js';
export { ADAPTER_SUPPORT, describeAdapter, isSupportedVersion, type AdapterSupport } from './versions.js';
