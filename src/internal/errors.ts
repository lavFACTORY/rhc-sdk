export type LavSdkErrorCode =
  | 'BAD_INPUT'
  | 'BAD_CARD_URI'
  | 'SLIPPAGE'
  | 'NO_ACCOUNT'
  | 'NO_CHAIN'
  | 'NO_VAULT'
  | 'STILL_STAKED'
  | 'RPC_LAG';

/// Base class, so a consumer catches every failure the SDK raises on purpose and reads `code` instead of
/// matching on a message.
export class LavSdkError extends Error {
  readonly code: LavSdkErrorCode;

  constructor(code: LavSdkErrorCode, message: string) {
    super(message);
    this.name = 'LavSdkError';
    this.code = code;
  }
}

export class CardFormatError extends LavSdkError {
  readonly uri: string;

  constructor(uri: string, detail: string) {
    super('BAD_CARD_URI', 'Card is not readable: ' + detail);
    this.name = 'CardFormatError';
    this.uri = uri;
  }
}

/// A simulated payout came out below the caller's floor, or below what the position reports.
export class SlippageError extends LavSdkError {
  readonly leg: 'body' | 'yield';
  readonly got: bigint;
  readonly minimum: bigint;

  constructor(leg: 'body' | 'yield', got: bigint, minimum: bigint) {
    super(
      'SLIPPAGE',
      'Simulated ' + leg + ' payout ' + got.toString() + ' is below the minimum ' + minimum.toString(),
    );
    this.name = 'SlippageError';
    this.leg = leg;
    this.got = got;
    this.minimum = minimum;
  }
}
