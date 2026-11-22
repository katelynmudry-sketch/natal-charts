import { describe, expect, it } from 'vitest';
import { elementBalance, elementOf } from '../lib/astro/elements';
import { ALL_PLANETS } from '../lib/astro/positions';
import type { Chart } from '../lib/astro/chart';
import type { Sign } from '../lib/astro/util';

const fake = (sign: Sign, rising: Sign | null): Chart =>
  ({
    planets: Object.fromEntries(ALL_PLANETS.map((id) => [id, { sign }])),
    rising: rising && { lon: 0, sign: rising, degree: 0 },
  }) as unknown as Chart;

describe('elements', () => {
  it('maps signs to elements', () => {
    expect(elementOf('Aries')).toBe('Fire');
    expect(elementOf('Taurus')).toBe('Earth');
    expect(elementOf('Gemini')).toBe('Air');
    expect(elementOf('Cancer')).toBe('Water');
    expect(elementOf('Pisces')).toBe('Water');
  });
  it('counts planets plus Rising', () => {
    const b = elementBalance(fake('Leo', 'Pisces'));
    expect(b.counts).toEqual({ Fire: 10, Earth: 0, Air: 0, Water: 1 });
    expect(b.total).toBe(11);
    expect(b.dominant).toEqual(['Fire']);
    expect(b.scarce).toEqual(['Earth', 'Air', 'Water']);
  });
  it('skips Rising when time unknown', () => {
    const b = elementBalance(fake('Leo', null));
    expect(b.total).toBe(10);
    expect(b.includesRising).toBe(false);
  });
});
