import { describe, expect, it } from 'vitest';
import { findAspects } from '../lib/astro/aspects';

const between = (deg: number) => findAspects({ sun: 0, moon: deg });

describe('aspect line styles', () => {
  it('draws opposition and square solid', () => {
    expect(between(180)[0]).toMatchObject({ type: 'Opposition', dotted: false });
    expect(between(90)[0]).toMatchObject({ type: 'Square', dotted: false });
  });
  it('draws trine and sextile dotted', () => {
    expect(between(120)[0]).toMatchObject({ type: 'Trine', dotted: true });
    expect(between(60)[0]).toMatchObject({ type: 'Sextile', dotted: true });
  });
  it('never reports a quincunx, even at exactly 150 degrees', () => {
    expect(between(150)).toEqual([]);
  });
  it('keeps the orbs: 8 for opposition, square and trine, 6 for sextile', () => {
    expect(between(180 - 8)).toHaveLength(1);
    expect(between(180 - 9)).toHaveLength(0);
    expect(between(60 + 6)).toHaveLength(1);
    expect(between(60 + 7)).toHaveLength(0);
  });
});

import { MOON_PHASES, moonPhaseLabel } from '../lib/astro/moonPhase';

describe('moonPhaseLabel', () => {
  it('says waxing or waning gibbous', () => {
    expect(moonPhaseLabel('Gibbous')).toBe('Waxing gibbous');
    expect(moonPhaseLabel('Disseminating')).toBe('Waning gibbous (Disseminating)');
  });
  it('leaves the other phases as they are', () => {
    for (const p of MOON_PHASES.filter((x) => x !== 'Gibbous' && x !== 'Disseminating')) expect(moonPhaseLabel(p)).toBe(p);
  });
});
