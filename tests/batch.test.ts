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

describe('blank location', () => {
  it('becomes an error row to fix by hand, without calling the geocoder', async () => {
    let called = false;
    const { items } = await buildBatch([row({ location: '' })], async () => { called = true; return []; }, { delayMs: 0 });
    expect(called).toBe(false);
    expect(items[0].status).toBe('error');
    expect(items[0].message).toMatch(/location is missing/i);
  });
});

describe('computeChart', () => {
  it('recalculates from edited date, time and place', () => {
    const a = computeChart({ date: '1990-01-15', time: '14:15' }, toronto);
    const b = computeChart({ date: '1990-01-15', time: '03:15' }, toronto);
    expect(a.rising?.sign).not.toBe(b.rising?.sign);
  });
});

import { matchExisting, reviewReasons } from '../lib/batch';
import type { PrivateRecord } from '../lib/records';

describe('reviewReasons', () => {
  it('flags an ambiguous date, even for a row that was fixed after a place error', () => {
    expect(reviewReasons(row({ dateAmbiguous: true }), [toronto])).toHaveLength(1);
  });
  it('flags a bare place with several matches', () => {
    expect(reviewReasons(row({ location: 'Toronto' }), [toronto, torontoOH])).toHaveLength(1);
  });
  it('has no reasons for a clear row', () => {
    expect(reviewReasons(row(), [toronto])).toEqual([]);
  });
});

const saved: PrivateRecord = {
  slug: 'abcdefghijkl', initials: 'TP', fullName: 'Test Person One', contact: 'a@example.com', date: '1990-01-15', time: '14:15',
  location: 'Toronto, Ontario, Canada', placeLabel: 'Hand picked place', latitude: 10, longitude: 20, zone: 'America/Toronto', paid: true,
  event: 'solarium', herbalAlly: { text: 'Rose', link: '' }, createdAt: '2026-11-21T00:00:00.000Z', updatedAt: '2026-11-21T00:00:00.000Z',
};

describe('matchExisting', () => {
  it('keeps the saved herbal ally and hand-picked place when the sheet row is unchanged', async () => {
    const { items } = await buildBatch([row()], geocode, { delayMs: 0 });
    const [m] = matchExisting(items, [saved]);
    expect(m.existing?.slug).toBe('abcdefghijkl');
    expect(m.places[0].label).toBe('Hand picked place');
    expect(m.placeIndex).toBe(0);
  });
  it('warns when the name matches a saved chart but the date differs', async () => {
    const { items } = await buildBatch([row({ date: '1991-02-02' })], geocode, { delayMs: 0 });
    const [m] = matchExisting(items, [saved]);
    expect(m.existing).toBeUndefined();
    expect(m.status).toBe('needsReview');
    expect(m.message).toMatch(/1990-01-15/);
  });
  it('leaves new people alone', async () => {
    const { items } = await buildBatch([row({ fullName: 'Someone New' })], geocode, { delayMs: 0 });
    expect(matchExisting(items, [saved])[0].existing).toBeUndefined();
  });
});

describe('reviewReasons with abbreviations and corrected spellings', () => {
  it('trusts the top match when the location has a province abbreviation', () => {
    expect(reviewReasons(row({ location: 'Edmonton AB' }), [toronto, torontoOH])).toEqual([]);
  });
  it('asks for a look when the spelling was corrected', () => {
    const fixed: Place = { ...toronto, corrected: 'Toronto' };
    const reasons = reviewReasons(row({ location: 'Toranto, Ontario' }), [fixed]);
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toMatch(/spelling/i);
  });
});
