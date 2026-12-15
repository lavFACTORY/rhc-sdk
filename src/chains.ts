import { defineChain, type Chain } from 'viem';

/// Robinhood Chain, where the factory, the vaults and their adapters live.
export const robinhood: Chain = defineChain({
  id: 4663,
  name: 'Robinhood Chain',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.mainnet.chain.robinhood.com'] },
  },
  blockExplorers: {
    default: {
      name: 'Robinhood Chain Explorer',
      url: 'https://explorer.mainnet.chain.robinhood.com',
    },
  },
});

/// Canonical deployments, read from lavFACTORY-protocol deployments.json.
export const FACTORY_ADDRESS = '0x262d4d478eFe72Eb1731310a4f7A252644aA4B5F' as const;
export const ERC6551_REGISTRY = '0x000000006551c19487814612e58FE06813775758' as const;
export const ERC6551_IMPLEMENTATION = '0xC55D74fba44eb126ef5F6FbCcb93e443d4f40902' as const;
export const TREASURY_ADDRESS = '0xeDbc87E40491b9edF65940acF63A5c0E81d8a4f1' as const;

/// PNS on Robinhood Chain. The launch record is the only on-chain link between a token and its adapter.
export const PNS_FACTORY = '0x7eD598BcEf8bd9Edd8C97A195C6d13f40801EC7e' as const;
export const PNS_FEE_ESCROW = '0xd3AFEB2a57f70eF218Aa82451c51B2fb0416Ac9e' as const;
