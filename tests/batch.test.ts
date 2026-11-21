import { describe, expect, it } from 'vitest';
import { buildBatch, computeChart } from '../lib/batch';
import type { ParsedRow } from '../lib/excel/parse';
import type { Place } from '../lib/geo/geocode';

const toronto: Place = { label: 'Toronto, Ontario, Canada', latitude: 43.65, longitude: -79.38, timezone: 'America/Toronto' };
const torontoOH: Place = { label: 'Toronto, Ohio, United States', latitude: 40.46, longitude: -80.6, timezone: 'America/New_York' };

const row = (over: Partial<ParsedRow> = {}): ParsedRow => ({
  rowNumber: 2, fullName: 'Test Person One', contact: 'a@example.com', date: '1990-01-15', dateAmbiguous: false,
  time: '14:15', location: 'Toronto, Ontario, Canada', ...over,
});

const geocode = async (q: string): Promise<Place[]> => {
  if (q.includes('Boom')) throw new Error('Place lookup failed.');
  if (q.includes('Nowhere')) return [];
  if (q === 'Toronto') return [toronto, torontoOH];
  return [toronto];
};

describe('buildBatch', () => {
  it('marks a clear row ready with a calculated chart', async () => {
    const { items } = await buildBatch([row()], geocode, { delayMs: 0 });
    expect(items[0].status).toBe('ready');
    expect(items[0].chart?.timeKnown).toBe(true);
    expect(items[0].places[0].label).toContain('Toronto');
  });
  it('needs review when the date is ambiguous', async () => {
    const { items } = await buildBatch([row({ dateAmbiguous: true })], geocode, { delayMs: 0 });
    expect(items[0].status).toBe('needsReview');
    expect(items[0].chart).not.toBeNull();
  });
  it('needs review when a bare place name has several matches', async () => {
    const { items } = await buildBatch([row({ location: 'Toronto' })], geocode, { delayMs: 0 });
    expect(items[0].status).toBe('needsReview');
    expect(items[0].places).toHaveLength(2);
  });
  it('trusts the top match when the location has a region or country', async () => {
    const { items } = await buildBatch([row({ location: 'Toronto, Ontario' })], geocode, { delayMs: 0 });
    expect(items[0].status).toBe('ready');
  });
  it('turns a geocoder failure into an error for that row only', async () => {
    const { items } = await buildBatch(
      [row({ location: 'Boom' }), row({ rowNumber: 3, fullName: 'Test Person Two' })],
      geocode,
      { delayMs: 0 },
    );
    expect(items[0].status).toBe('error');
    expect(items[0].message).toMatch(/lookup failed/i);
    expect(items[1].status).toBe('ready');
  });
  it('errors when no place is found', async () => {
    const { items } = await buildBatch([row({ location: 'Nowhere' })], geocode, { delayMs: 0 });
    expect(items[0].status).toBe('error');
    expect(items[0].message).toMatch(/no place/i);
  });
  it('calculates an unknown-time chart without rising', async () => {
    const { items } = await buildBatch([row({ time: null })], geocode, { delayMs: 0 });
    expect(items[0].chart?.timeKnown).toBe(false);
    expect(items[0].chart?.rising).toBeNull();
  });
});

describe('computeChart', () => {
  it('recalculates from edited date, time and place', () => {
    const a = computeChart({ date: '1990-01-15', time: '14:15' }, toronto);
    const b = computeChart({ date: '1990-01-15', time: '03:15' }, toronto);
    expect(a.rising?.sign).not.toBe(b.rising?.sign);
  });
});
