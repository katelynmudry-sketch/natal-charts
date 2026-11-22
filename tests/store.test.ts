import { describe, expect, it } from 'vitest';
import { memoryStore } from '../lib/store';
import { buildChart } from '../lib/astro/chart';
import { toPublicChart, type PrivateRecord } from '../lib/records';

const chart = buildChart({ date: '1990-01-15', time: null, zone: 'America/Toronto', latitude: 43.65, longitude: -79.38 });
const rec = (slug: string): PrivateRecord => ({
  slug, initials: 'TP', fullName: 'Test Person', contact: 'x@example.com', date: '1990-01-15', time: null,
  location: 'Toronto', placeLabel: 'Toronto, Ontario, Canada', latitude: 43.65, longitude: -79.38,
  zone: 'America/Toronto', paid: true, event: 'solarium', herbalAlly: { text: '', link: '' },
  createdAt: '2026-11-21T00:00:00.000Z', updatedAt: '2026-11-21T00:00:00.000Z',
});

describe('memoryStore', () => {
  it('round trips public and private records and lists private ones', async () => {
    const s = memoryStore();
    await s.putPublic(toPublicChart(rec('aaa'), chart));
    await s.putPrivate(rec('aaa'));
    await s.putPrivate(rec('bbb'));
    expect((await s.getPublic('aaa'))?.displayName).toBe('Test P.');
    expect((await s.getPrivate('aaa'))?.fullName).toBe('Test Person');
    expect((await s.listPrivate()).map((r) => r.slug).sort()).toEqual(['aaa', 'bbb']);
  });
  it('returns null for unknown slugs', async () => {
    const s = memoryStore();
    expect(await s.getPublic('nope')).toBeNull();
    expect(await s.getPrivate('nope')).toBeNull();
  });
  it('keeps public and private data separate', async () => {
    const s = memoryStore();
    await s.putPrivate(rec('ccc'));
    expect(await s.getPublic('ccc')).toBeNull();
  });
});

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileStore } from '../lib/store';

describe('fileStore (local development only)', () => {
  it('round trips records on disk and keeps public and private apart', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'natal-store-'));
    try {
      const s = fileStore(dir);
      await s.putPublic(toPublicChart(rec('aaa'), chart));
      await s.putPrivate(rec('aaa'));
      await s.putPrivate(rec('bbb'));
      expect((await s.getPublic('aaa'))?.displayName).toBe('Test P.');
      expect(await s.getPublic('bbb')).toBeNull();
      expect((await s.listPrivate()).map((r) => r.slug).sort()).toEqual(['aaa', 'bbb']);
      expect(await s.getPrivate('nope')).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
