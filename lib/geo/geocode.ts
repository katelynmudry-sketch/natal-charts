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

/** The most matches offered in the pick list, after ranking. */
const MAX_MATCHES = 20;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchResults(name: string): Promise<GeocodeResult[]> {
  const url =
    // 100 is the service's maximum. The province is only used to rank afterwards, so a short list can leave out
    // the wanted town ("Creston, BC" comes after ten other Crestons).
    'https://geocoding-api.open-meteo.com/v1/search?count=100&language=en&format=json&name=' + encodeURIComponent(name);
  const res = await fetch(url);
  if (!res.ok) throw new Error('Place lookup failed. Check your connection and try again.');
  const data = (await res.json()) as { results?: GeocodeResult[] };
  return data.results ?? [];
}

/**
 * Searches a name, adding the spaced spelling of joined names ("LaCrosse" is listed as "La Crosse").
 * Regions are sent along with the name ("Creston, british columbia").
 */
async function fetchWithSpacing(name: string, regions: string[] = []): Promise<GeocodeResult[]> {
  const query = (n: string) => [n, ...regions].join(', ');
  const results = await fetchResults(query(name));
  const spaced = spacedName(name);
  if (!spaced) return results;
  const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase();
  // Only matches that differ by the space alone, so "Lancaster" can't pull in something unrelated.
  const extra = (await fetchResults(query(spaced))).filter((r) => squash(r.name) === squash(name));
  const seen = new Set(extra.map((r) => `${r.latitude},${r.longitude}`));
  return [...extra, ...results.filter((r) => !seen.has(`${r.latitude},${r.longitude}`))];
}

/**
 * Searches the name together with its province or country. The service finds nothing for some of these
 * ("Leeds, united kingdom"), so the name is then searched alone and the region only used for ranking.
 */
async function fetchInRegion(name: string, hints: string[]): Promise<GeocodeResult[]> {
  if (hints.length > 0) {
    const results = await fetchWithSpacing(name, hints);
    if (results.length > 0) return results;
  }
  return fetchWithSpacing(name);
}

/**
 * Looks up a birthplace with the free Open-Meteo geocoding API.
 * Only the place text is sent. It never sees the birth date, time or name.
 * "Edmonton AB" and "Toronto, Ontario, Canada" both work: the town is searched with the province or
 * country, or alone if that finds nothing, and matches are ranked by region. If nothing is found, common spelling slips are tried
 * ("Winnepeg" finds Winnipeg) and the result is marked as corrected so it gets a second look.
 */
export async function searchPlaces(text: string): Promise<Place[]> {
  let { name, hints } = splitLocation(text);
  if (!name) return [];

  let results = await fetchInRegion(name, hints);
  const trailing = results.length === 0 ? splitTrailingRegion(name) : null;
  if (trailing) {
    name = trailing.name;
    hints = [trailing.region, ...hints];
    results = await fetchInRegion(name, hints);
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

  const ranked = rankPlaces(results, hints).slice(0, MAX_MATCHES);
  return corrected ? ranked.map((p) => ({ ...p, corrected })) : ranked;
}
