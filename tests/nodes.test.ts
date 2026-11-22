import { describe, expect, it } from 'vitest';
import { lunarNodes, meanNorthNode } from '../lib/astro/nodes';
import { buildChart } from '../lib/astro/chart';
import { ALL_PLANETS } from '../lib/astro/positions';

describe('mean lunar node', () => {
  it('matches the Meeus value at J2000 (125.04452 deg, 5 deg 02 min Leo)', () => {
    const lon = meanNorthNode(new Date('2000-01-01T12:00:00Z'));
    expect(lon).toBeCloseTo(125.04452, 4);
    const n = lunarNodes(new Date('2000-01-01T12:00:00Z'), null);
    expect(n.north.sign).toBe('Leo');
    expect(Math.floor(n.north.degree)).toBe(5);
    expect(Math.round((n.north.degree % 1) * 60)).toBe(3); // 5.04452 deg = 5 deg 02.7 min
    expect(n.south.sign).toBe('Aquarius');
  });

  it('moves backward about 19.34 degrees a year', () => {
    const a = meanNorthNode(new Date('2000-01-01T12:00:00Z'));
    const b = meanNorthNode(new Date('2001-01-01T12:00:00Z'));
    expect((a - b + 360) % 360).toBeGreaterThan(19.2);
    expect((a - b + 360) % 360).toBeLessThan(19.5);
  });

  it('keeps the South Node exactly opposite and in 0..360, including across the wrap', () => {
    for (const iso of ['1950-03-02T00:00:00Z', '1988-07-04T12:15:00Z', '2000-01-01T12:00:00Z', '2031-12-31T23:59:00Z']) {
      const n = lunarNodes(new Date(iso), null);
      expect(n.north.lon).toBeGreaterThanOrEqual(0);
      expect(n.north.lon).toBeLessThan(360);
      expect((n.south.lon - n.north.lon + 360) % 360).toBeCloseTo(180, 9);
    }
  });
});

describe('nodes in a built chart (made-up birth)', () => {
  const timed = buildChart({ date: '1988-07-04', time: '08:15', zone: 'America/Toronto', latitude: 43.65, longitude: -79.38 });
  const untimed = buildChart({ date: '1988-07-04', time: null, zone: 'America/Toronto', latitude: 43.65, longitude: -79.38 });

  it('has sign, degree-in-sign and whole sign house on a timed chart', () => {
    const n = timed.nodes!;
    // Verified against the rendered chart: Leo Rising, North Node 17°21' Pisces (house 8), South Node Virgo (house 2).
    expect(n.north.sign).toBe('Pisces');
    expect(n.north.house).toBe(8);
    expect(n.south.sign).toBe('Virgo');
    expect(n.south.house).toBe(2);
    expect(Math.floor(n.north.degree)).toBe(17);
    expect(n.north.degree).toBeGreaterThanOrEqual(0);
    expect(n.north.degree).toBeLessThan(30);
    expect(n.south.sign).not.toBe(n.north.sign);
    expect(n.north.house).toBeGreaterThanOrEqual(1);
    expect(n.north.house).toBeLessThanOrEqual(12);
    expect(((n.south.house as number) - (n.north.house as number) + 12) % 12).toBe(6);
    expect(n.north.degree).toBeCloseTo(n.south.degree, 9);
  });

  it('has signs only when the birth time is unknown', () => {
    expect(untimed.nodes!.north.house).toBeNull();
    expect(untimed.nodes!.south.house).toBeNull();
    expect(untimed.nodes!.north.sign).toBe(timed.nodes!.north.sign);
  });

  it('does not add the nodes to the planet list', () => {
    expect(Object.keys(timed.planets).sort()).toEqual([...ALL_PLANETS].sort());
  });
});
