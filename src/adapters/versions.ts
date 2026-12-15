/**
 * What this package claims about adapter support, in one place, so a page or an agent can quote it without
 * paraphrasing code.
 *
 * The release line is 1.0.x and it targets PONS v2 launches. The chain shows both generations at once: of the
 * eleven adapters bound to the eleven vaults, three still answer v1.0.0-BETA and eight answer v1.0.1. So 1.0.0
 * is not "the release", it is the beta tail that some vaults sit on, and nothing here assumes either label.
 *
 * That is a statement about the adapter ABI and the behaviour this package encodes, not about which instances
 * are deployed: the SDK never assumes an address, it reads `VERSION()` from the adapter it is given.
 * PONS v3 is not supported by this line.
 */
export const ADAPTER_SUPPORT = {
  releaseLine: '1.0.x',
  versions: ['lavADAPTER v1.0.1 (PNS)', 'lavADAPTER v1.0.1 (PNS, native ETH)'],
  target: 'PONS v2 launches',
  pairs: [
    'ERC-20 quote token, USDG in the shipped presets',
    'native ETH, wrapped into WETH by the adapter',
  ],
  notSupported: ['PONS v3 launches'],
} as const;

export type AdapterSupport = typeof ADAPTER_SUPPORT;

/// True when the adapter reports the release line this package was written against.
export function isSupportedVersion(version: string): boolean {
  return version.startsWith('lavADAPTER v1.0');
}

/// A one line description for a log line, a page or an agent prompt.
export function describeAdapter(version: string, variant: 'usdg' | 'weth'): string {
  const supported = isSupportedVersion(version);
  const kind = variant === 'weth' ? 'native ETH pair, pays in WETH' : 'ERC-20 pair';
  return version + ' (' + kind + '), ' + (supported ? 'supported: PONS v2' : 'not a 1.0.x adapter');
}
