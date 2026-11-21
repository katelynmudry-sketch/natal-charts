import { describe, expect, it } from 'vitest';
import { buildChart } from '../lib/astro/chart';
import { assertPublicSafe, toPublicChart, type PrivateRecord } from '../lib/records';
import { linksCsv } from '../lib/links';

const chart = buildChart({ date: '1990-01-15', time: '14:15', zone: 'America/Toronto', latitude: 43.65, longitude: -79.38 });

const record: PrivateRecord = {
  slug: 'abc123def456',
  initials: 'MS',
  fullName: 'Maria Santos',
  contact: 'maria@example.com',
  date: '1990-01-15',
  time: '14:15',
  location: 'Toronto, Ontario, Canada',
  placeLabel: 'Toronto, Ontario, Canada',
  latitude: 43.65,
  longitude: -79.38,
  zone: 'America/Toronto',
  paid: true,
  event: 'solarium',
  herbalAlly: { text: 'Rose', link: '' },
  createdAt: '2026-11-21T00:00:00.000Z',
  updatedAt: '2026-11-21T00:00:00.000Z',
};

describe('toPublicChart', () => {
  it('uses first name plus last initial and passes the privacy guard', () => {
    const pub = toPublicChart(record, chart);
    expect(pub.displayName).toBe('Maria S.');
    expect(pub.slug).toBe('abc123def456');
    expect(() => assertPublicSafe(pub)).not.toThrow();
  });
  it('contains none of the private values anywhere in its JSON', () => {
    const json = JSON.stringify(toPublicChart(record, chart));
    for (const secret of ['Maria Santos', 'maria@example.com', '1990-01-15', 'Toronto', 'America/Toronto', '14:15']) {
      expect(json).not.toContain(secret);
    }
  });
  it('survives a JSON round trip unchanged', () => {
    const pub = toPublicChart(record, chart);
    expect(JSON.parse(JSON.stringify(pub))).toEqual(pub);
  });
});

describe('assertPublicSafe', () => {
  it('throws for a private key at any depth', () => {
    expect(() => assertPublicSafe({ a: { dob: 'x' } })).toThrow();
    expect(() => assertPublicSafe({ list: [{ contact: 'x' }] })).toThrow();
    expect(() => assertPublicSafe({ fullName: 'x' })).toThrow();
    expect(() => assertPublicSafe({ location: 'x' })).toThrow();
    expect(() => assertPublicSafe({ time: '14:15' })).toThrow();
  });
  it('allows ordinary chart data', () => {
    expect(() => assertPublicSafe({ chart, timeKnown: true })).not.toThrow();
  });
});

describe('linksCsv', () => {
  it('writes Name,Contact,Link and quotes commas and quotes', () => {
    const csv = linksCsv(
      [{ ...record, fullName: 'Santos, Maria "Mari"', contact: 'a@b.c' }],
      'https://charts.example.com',
    );
    const [header, line] = csv.trim().split('\n');
    expect(header).toBe('Name,Contact,Link');
    expect(line).toBe('"Santos, Maria ""Mari""",a@b.c,https://charts.example.com/c/abc123def456');
  });
});
