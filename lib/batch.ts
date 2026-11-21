import { buildChart, type Chart } from './astro/chart';
import type { ParsedRow } from './excel/parse';
import type { Place } from './geo/geocode';

export interface BatchItem {
  row: ParsedRow;
  /** Place matches, best first. */
  places: Place[];
  placeIndex: number;
  status: 'ready' | 'needsReview' | 'error';
  chart: Chart | null;
  message: string;
}

/** Calculates a chart for edited date, time and place. Runs in the browser. */
export function computeChart(birth: { date: string; time: string | null }, place: Pick<Place, 'latitude' | 'longitude' | 'timezone'>): Chart {
  return buildChart({
    date: birth.date,
    time: birth.time,
    zone: place.timezone,
    latitude: place.latitude,
    longitude: place.longitude,
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Looks up every row's place and calculates its chart, one row at a time (the geocoder is free
 * and rate limited). A failing row becomes status "error" and never stops the others.
 * A row needs review when its date is ambiguous, or when a bare place name ("Toronto") has several matches.
 */
export async function buildBatch(
  rows: ParsedRow[],
  geocode: (query: string) => Promise<Place[]>,
  opts: { delayMs?: number } = {},
): Promise<{ items: BatchItem[] }> {
  const delayMs = opts.delayMs ?? 250;
  const items: BatchItem[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (i > 0 && delayMs > 0) await sleep(delayMs);
    const base = { row, places: [] as Place[], placeIndex: 0, chart: null as Chart | null };
    try {
      const places = await geocode(row.location);
      if (places.length === 0) {
        items.push({ ...base, status: 'error', message: `No place found for "${row.location}". Try a different spelling or enter coordinates.` });
        continue;
      }
      const chart = computeChart(row, places[0]);
      const bare = !row.location.includes(',');
      const reasons: string[] = [];
      if (row.dateAmbiguous) reasons.push('Confirm the date (day and month could be swapped).');
      if (bare && places.length > 1) reasons.push('Several places match. Pick the right one.');
      items.push({
        ...base,
        places,
        chart,
        status: reasons.length ? 'needsReview' : 'ready',
        message: reasons.join(' '),
      });
    } catch (e) {
      items.push({ ...base, status: 'error', message: e instanceof Error ? e.message : 'Something went wrong with this row.' });
    }
  }
  return { items };
}
