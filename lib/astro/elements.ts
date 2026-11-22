import type { Chart } from './chart';
import { ALL_PLANETS } from './positions';
import { SIGNS, type Sign } from './util';

export const ELEMENTS = ['Fire', 'Earth', 'Air', 'Water'] as const;
export type Element = (typeof ELEMENTS)[number];

export function elementOf(sign: Sign): Element {
  return ELEMENTS[SIGNS.indexOf(sign) % 4];
}

export interface ElementBalance {
  counts: Record<Element, number>;
  total: number;
  /** Elements tied for the most placements. */
  dominant: Element[];
  /** Elements with 0 or 1 placement. */
  scarce: Element[];
  includesRising: boolean;
}

/** One count per placement: the ten planets (Moon in its birth sign) plus the Rising sign when the time is known. */
export function elementBalance(chart: Chart): ElementBalance {
  const counts: Record<Element, number> = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
  for (const id of ALL_PLANETS) counts[elementOf(chart.planets[id].sign)]++;
  if (chart.rising) counts[elementOf(chart.rising.sign)]++;
  const max = Math.max(...ELEMENTS.map((e) => counts[e]));
  return {
    counts,
    total: ELEMENTS.reduce((n, e) => n + counts[e], 0),
    dominant: ELEMENTS.filter((e) => counts[e] === max),
    scarce: ELEMENTS.filter((e) => counts[e] <= 1),
    includesRising: chart.rising !== null,
  };
}
