import {
  anyMatchesHint, rankPlaces, spacedName, spellingVariants, splitLocation, splitTrailingRegion, type GeocodeResult,
} from './query';

export interface Place {
  label: string;
  latitude: number;
  longitude: number;
  timezone: string;
  /** Set when the typed name wasn't found and this spelling was used instead. */
  corrected?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchResults(name: string): Promise<GeocodeResult[]> {
  const url =
    'https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&format=json&name=' + encodeURIComponent(name);
  const res = await fetch(url);
  if (!res.ok) throw new Error('Place lookup failed. Check your connection and try again.');
  const data = (await res.json()) as { results?: GeocodeResult[] };
  return data.results ?? [];
}

/** Searches a name, adding the spaced spelling of joined names ("LaCrosse" is listed as "La Crosse"). */
async function fetchWithSpacing(name: string): Promise<GeocodeResult[]> {
  const results = await fetchResults(name);
  const spaced = spacedName(name);
  if (!spaced) return results;
  const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase();
  // Only matches that differ by the space alone, so "Lancaster" can't pull in something unrelated.
  const extra = (await fetchResults(spaced)).filter((r) => squash(r.name) === squash(name));
  const seen = new Set(extra.map((r) => `${r.latitude},${r.longitude}`));
  return [...extra, ...results.filter((r) => !seen.has(`${r.latitude},${r.longitude}`))];
}

/**
 * Looks up a birthplace with the free Open-Meteo geocoding API.
 * Only the place text is sent. It never sees the birth date, time or name.
 * "Edmonton AB" and "Toronto, Ontario, Canada" both work: the first word(s) are searched and the
 * province or country is used to rank matches. If nothing is found, common spelling slips are tried
 * ("Winnepeg" finds Winnipeg) and the result is marked as corrected so it gets a second look.
 */
export async function searchPlaces(text: string): Promise<Place[]> {
  let { name, hints } = splitLocation(text);
  if (!name) return [];

  let results = await fetchWithSpacing(name);
  const trailing = results.length === 0 ? splitTrailingRegion(name) : null;
  if (trailing) {
    name = trailing.name;
    hints = [trailing.region, ...hints];
    results = await fetchWithSpacing(name);
  }
  let corrected: string | undefined;
  if (results.length === 0) {
    // Prefer a spelling whose result also fits the province or country that was typed
    // ("Toranto, Ontario" should find Toronto, not Taranto in Italy). Keep the first other hit as a fallback.
    let fallback: { variant: string; found: GeocodeResult[] } | null = null;
    for (const variant of spellingVariants(name)) {
      await sleep(120);
      const found = await fetchResults(variant);
      if (found.length === 0) continue;
      if (anyMatchesHint(found, hints)) {
        results = found;
        corrected = variant;
        fallback = null;
        break;
      }
      fallback ??= { variant, found };
    }
    if (fallback) {
      results = fallback.found;
      corrected = fallback.variant;
    }
  }

  const ranked = rankPlaces(results, hints);
  return corrected ? ranked.map((p) => ({ ...p, corrected })) : ranked;
}
