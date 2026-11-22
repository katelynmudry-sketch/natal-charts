import { describe, expect, it } from 'vitest';
import { loadChartPage } from '../lib/chartPage';
import { memoryStore } from '../lib/store';
import { buildChart } from '../lib/astro/chart';
import { toPublicChart, type PrivateRecord } from '../lib/records';

const chart = buildChart({ date: '1990-01-15', time: null, zone: 'America/Toronto', latitude: 43.65, longitude: -79.38 });
const rec: PrivateRecord = {
  slug: 'abcdefghijkl', initials: 'TP', fullName: 'Test Person', contact: 'x@example.com', date: '1990-01-15', time: null,
  location: 'Toronto', placeLabel: 'Toronto, Ontario, Canada', latitude: 43.65, longitude: -79.38, zone: 'America/Toronto',
  paid: true, event: 'solarium', herbalAlly: { text: '', link: '' },
  createdAt: '2026-11-21T00:00:00.000Z', updatedAt: '2026-11-21T00:00:00.000Z',
};

describe('loadChartPage', () => {
  it('returns the public chart for an existing slug', async () => {
    const store = memoryStore();
    await store.putPublic(toPublicChart(rec, chart));
    const page = await loadChartPage('abcdefghijkl', store);
    expect(page?.displayName).toBe('Test P.');
  });
  it('returns null for an unknown slug', async () => {
    expect(await loadChartPage('nopenopenope', memoryStore())).toBeNull();
  });
  it('returns null for a slug that has only a private record', async () => {
    const store = memoryStore();
    await store.putPrivate(rec);
    expect(await loadChartPage('abcdefghijkl', store)).toBeNull();
  });
  it('rejects slugs with odd characters without touching the store', async () => {
    const store = memoryStore();
    expect(await loadChartPage('../admin/abc', store)).toBeNull();
    expect(await loadChartPage('', store)).toBeNull();
  });
});
