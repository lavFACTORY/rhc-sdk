import { parseAbi } from 'viem';

/**
 * PNS launch factory on Robinhood Chain, `0x7eD598BcEf8bd9Edd8C97A195C6d13f40801EC7e`.
 *
 * One function is enough to find an adapter, and it is the only on-chain link there is: the adapter is the
 * `creatorFeeRecipient` of the launch record. The struct has fifteen fields and sits in a tuple, so the ABI is
 * written as plain JSON with explicit components; a wrong order would decode into the wrong field with no error.
 *
 * Transcribed from the `PnsLaunch` struct in the adapter sources, which declares the same order.
 */
export const pnsFactoryAbi = [
  {
    type: 'function',
    name: 'getLaunchedToken',
    stateMutability: 'view',
    inputs: [{ name: 'token', type: 'address' }],
    outputs: [
      {
        name: '',
        type: 'tuple',
        components: [
          { name: 'token', type: 'address' },
          { name: 'curve', type: 'address' },
          { name: 'deployer', type: 'address' },
          { name: 'creatorFeeRecipient', type: 'address' },
          { name: 'pairToken', type: 'address' },
          { name: 'graduationThreshold', type: 'uint256' },
          { name: 'poolFee', type: 'uint24' },
          { name: 'tickSpacing', type: 'int24' },
          { name: 'creatorTaxBps', type: 'uint16' },
          { name: 'buybackEnabled', type: 'bool' },
          { name: 'phase', type: 'uint8' },
          { name: 'sweptQuote', type: 'uint256' },
          { name: 'sweptTokens', type: 'uint256' },
          { name: 'sweptAt', type: 'uint256' },
          { name: 'exists', type: 'bool' },
        ],
      },
    ],
  },
] as const;

/**
 * The bonding curve of one launch, as far as the SDK needs it. `sweepCurve()` on the adapter asks the curve to
 * push its accrued fees into the escrow, and a graduated curve answers that call with a revert, which the adapter
 * swallows into `CurveSweep(curve, false)`. Reading `graduated()` first turns a silently wasted transaction into a
 * clear refusal.
 */
export const pnsCurveAbi = parseAbi([
  'function graduated() view returns (bool)',
  'function feeBps() view returns (uint256)',
]);
