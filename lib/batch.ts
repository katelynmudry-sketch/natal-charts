import { buildChart, type Chart } from './astro/chart';
import type { ParsedRow } from './excel/parse';
import type { Place } from './geo/geocode';
import { splitLocation } from './geo/query';
import { personKey } from './names';
import type { PrivateRecord } from './records';

export interface BatchItem {
  row: ParsedRow;
  /** Place matches, best first. */
  places: Place[];
  placeIndex: number;
  status: 'ready' | 'needsReview' | 'error';
  chart: Chart | null;
  message: string;
  /** Set when this row is the same person (name and date) as a saved chart. Saving updates that chart. */
  existing?: PrivateRecord;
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

/**
 * Why a row needs a second look: an ambiguous date, or a bare place name ("Toronto") with several matches.
 * Also used after edits, so a fixed place can't hide an unconfirmed date.
 */
export function reviewReasons(row: ParsedRow, places: Place[]): string[] {
  const reasons: string[] = [];
  if (row.dateAmbiguous) reasons.push('Confirm the date (day and month could be swapped).');
  const bare = splitLocation(row.location).hints.length === 0;
  if (bare && places.length > 1) reasons.push('Several places match. Pick the right one.');
  const corrected = places[0]?.corrected;
  if (corrected) reasons.push(`Spelling corrected to "${corrected}". Check it is the right place.`);
  return reasons;
}

/**
 * Links rows to charts saved earlier, so a re-upload updates them instead of wiping Katelyn's fixes.
 * Same name and date, same location text: keep the saved (possibly hand-picked) place first.
 * Same name but a different date: ask for a look, since it may be a corrected date or a different person.
 */
export function matchExisting(items: BatchItem[], saved: PrivateRecord[]): BatchItem[] {
  const byPerson = new Map(saved.map((r) => [personKey(r.fullName, r.date), r]));
  const byName = new Map(saved.map((r) => [personKey(r.fullName, ''), r]));
  return items.map((it) => {
    const hit = byPerson.get(personKey(it.row.fullName, it.row.date));
    if (hit) {
      const savedPlace: Place = { label: hit.placeLabel, latitude: hit.latitude, longitude: hit.longitude, timezone: hit.zone };
      const sameText = it.row.location.trim() === hit.location.trim();
      const places = sameText ? [savedPlace, ...it.places.filter((p) => p.label !== savedPlace.label)] : it.places;
      let chart = it.chart;
      if (sameText) {
        try { chart = computeChart(it.row, savedPlace); } catch { /* keep the existing chart */ }
      }
      return { ...it, existing: hit, places, placeIndex: 0, chart };
    }
    const sameName = byName.get(personKey(it.row.fullName, ''));
    if (sameName && it.status !== 'error') {
      return {
        ...it,
        status: 'needsReview' as const,
        message: `${it.message} A saved chart for this name has the date ${sameName.date}. Saving will create a new chart with a new link.`.trim(),
      };
    }
    return it;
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
    if (!row.location.trim()) {
      items.push({ ...base, status: 'error', message: 'Location is missing. Search for a place or enter coordinates below.' });
      continue;
    }
    try {
      const places = await geocode(row.location);
      if (places.length === 0) {
        items.push({ ...base, status: 'error', message: `No place found for "${row.location}". Try a different spelling or enter coordinates.` });
        continue;
      }
      const chart = computeChart(row, places[0]);
      const reasons = reviewReasons(row, places);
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
