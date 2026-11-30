import { describe, expect, it } from 'vitest';
import { buildChart } from '../lib/astro/chart';
import { mostDignified } from '../lib/astro/chartRuler';
import { horizonEvent, sectFromPositions } from '../lib/astro/sect';
import { loadChartPage } from '../lib/chartPage';
import type { PublicChart } from '../lib/records';
import { memoryStore } from '../lib/store';

const ASC = 100;
const at = (pastAsc: number) => (ASC + pastAsc + 360) % 360;

describe('day or night follows the Ascendant', () => {
  it.each([
    ['just before sunrise', 0.75, false, 'sunrise'],
    ['just after sunrise', -0.75, true, 'sunrise'],
    ['just before sunset', 180.75, true, 'sunset'],
    ['just after sunset', 179.25, false, 'sunset'],
  ] as const)('%s', (_label, pastAsc, isDay, event) => {
    const s = sectFromPositions(at(pastAsc), ASC, -0.32, true);
    expect(s.isDay).toBe(isDay);
    expect(s.allyPlanet).toBe(isDay ? 'jupiter' : 'venus');
    expect(s.teacherPlanet).toBe(isDay ? 'mars' : 'saturn');
    expect(s.nearHorizon).toBe(true);
    expect(horizonEvent(at(pastAsc), ASC)).toBe(event);
  });

  it('is not near the horizon more than 1 degree away', () => {
    expect(sectFromPositions(at(5), ASC, -4, true).nearHorizon).toBe(false);
    expect(sectFromPositions(at(2), ASC, -1.5, true).nearHorizon).toBe(false);
  });
});

describe('charts saved under the old rule', () => {
  it('are corrected when the page loads, including the most dignified planet', async () => {
    const chart = buildChart({ date: '1990-07-01', time: '14:15', zone: 'America/Toronto', latitude: 43.65, longitude: -79.38 });
    // Fake an old save: the Sun just under the Ascendant, wrongly stored as a day chart.
    const sunLon = chart.planets.sun.lon;
    chart.rising = { ...chart.rising!, lon: (sunLon - 0.75 + 360) % 360 };
    chart.sect = { ...chart.sect!, isDay: true, allyPlanet: 'jupiter', teacherPlanet: 'mars', sunAltitude: -0.32, nearHorizon: true };
    const store = memoryStore();
    const old: PublicChart = {
      slug: 'abcdefghijkl', displayName: 'Test P.', event: 'solarium', createdAt: '2026-11-21T00:00:00.000Z',
      chart, herbalAlly: { text: '', link: '' },
    };
    await store.putPublic(old);

    const page = await loadChartPage('abcdefghijkl', store);
    expect(page?.chart.sect?.isDay).toBe(false);
    expect(page?.chart.sect?.allyPlanet).toBe('venus');
    const best = mostDignified(chart.planets, false);
    expect(page?.chart.dignified.planet).toBe(best.planets[0]);
    expect(page?.chart.dignified.score).toBe(best.score);
    expect(page?.chart.dignified.alsoTied).toEqual(best.planets.slice(1));
  });
});
