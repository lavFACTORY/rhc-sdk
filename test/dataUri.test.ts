import { describe, expect, it } from 'vitest';
import { isDataUri, parseDataUri } from '../src/internal/dataUri.js';

const json = '{"name":"lavTEST #1","image":"data:image/svg+xml;base64,PHN2Zy8+"}';

describe('parseDataUri', () => {
  it('reads a base64 payload', () => {
    const parsed = parseDataUri('data:application/json;base64,' + btoa(json));
    expect(parsed.mime).toBe('application/json');
    expect(parsed.isBase64).toBe(true);
    expect(JSON.parse(parsed.body).name).toBe('lavTEST #1');
  });

  it('reads a percent encoded payload', () => {
    const parsed = parseDataUri('data:application/json,' + encodeURIComponent(json));
    expect(parsed.isBase64).toBe(false);
    expect(JSON.parse(parsed.body).name).toBe('lavTEST #1');
  });

  it('rejects a plain uri', () => {
    expect(isDataUri('https://example.com/1.json')).toBe(false);
    expect(() => parseDataUri('https://example.com/1.json')).toThrowError(/not a data URI/);
  });

  it('rejects a data uri without a payload separator', () => {
    expect(() => parseDataUri('data:application/json;base64')).toThrowError(/no payload separator/);
  });
});
