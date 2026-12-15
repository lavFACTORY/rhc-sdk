import { CardFormatError } from './errors.js';

export type ParsedDataUri = {
  mime: string;
  body: string;
  isBase64: boolean;
};

const DATA_PREFIX = 'data:';

export function isDataUri(value: string): boolean {
  return value.startsWith(DATA_PREFIX);
}

/// The descriptor answers a data URI, base64 or percent encoded, and the vault falls back to a plain baseURI
/// when no descriptor is bound. Both payload flavours are decoded here, so a descriptor change cannot break
/// the reader.
export function parseDataUri(uri: string): ParsedDataUri {
  if (!isDataUri(uri)) {
    throw new CardFormatError(uri.slice(0, 64), 'not a data URI');
  }
  const comma = uri.indexOf(',');
  if (comma < 0) {
    throw new CardFormatError(uri.slice(0, 64), 'no payload separator');
  }
  const meta = uri.slice(DATA_PREFIX.length, comma).split(';');
  const payload = uri.slice(comma + 1);
  const isBase64 = meta.includes('base64');
  const mime = meta[0] === undefined || meta[0] === '' ? 'text/plain' : meta[0];

  if (isBase64) return { mime, body: decodeBase64Utf8(payload), isBase64: true };
  return { mime, body: decodeURIComponent(payload), isBase64: false };
}

function decodeBase64Utf8(payload: string): string {
  const binary = atob(payload.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
