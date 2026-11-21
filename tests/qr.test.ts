import { describe, expect, it } from 'vitest';
import { qrDataUrl } from '../lib/qr';

describe('qrDataUrl', () => {
  it('returns a PNG data URL', async () => {
    const url = await qrDataUrl('https://example.com/c/abc123def456');
    expect(url.startsWith('data:image/png;base64,')).toBe(true);
  });
  it('makes different codes for different links', async () => {
    const a = await qrDataUrl('https://example.com/c/aaaaaaaaaaaa');
    const b = await qrDataUrl('https://example.com/c/bbbbbbbbbbbb');
    expect(a).not.toBe(b);
  });
});
