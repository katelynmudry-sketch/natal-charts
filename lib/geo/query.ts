import type { Place } from './geocode';

/** Province, state and country shortcuts people type after a city: "Edmonton AB", "Portland OR", "Leeds UK". */
const ABBREVIATIONS: Record<string, string> = {
  // Canada
  ab: 'alberta', bc: 'british columbia', mb: 'manitoba', nb: 'new brunswick', nl: 'newfoundland and labrador',
  ns: 'nova scotia', nt: 'northwest territories', nu: 'nunavut', on: 'ontario', pe: 'prince edward island',
  pei: 'prince edward island', qc: 'quebec', sk: 'saskatchewan', yt: 'yukon',
  // United States
  al: 'alabama', ak: 'alaska', az: 'arizona', ar: 'arkansas', ca: 'california', co: 'colorado', ct: 'connecticut',
  de: 'delaware', dc: 'district of columbia', fl: 'florida', ga: 'georgia', hi: 'hawaii', id: 'idaho', il: 'illinois',
  in: 'indiana', ia: 'iowa', ks: 'kansas', ky: 'kentucky', la: 'louisiana', me: 'maine', md: 'maryland',
  ma: 'massachusetts', mi: 'michigan', mn: 'minnesota', ms: 'mississippi', mo: 'missouri', mt: 'montana',
  ne: 'nebraska', nv: 'nevada', nh: 'new hampshire', nj: 'new jersey', nm: 'new mexico', ny: 'new york',
  nc: 'north carolina', nd: 'north dakota', oh: 'ohio', ok: 'oklahoma', or: 'oregon', pa: 'pennsylvania',
  ri: 'rhode island', sc: 'south carolina', sd: 'south dakota', tn: 'tennessee', tx: 'texas', ut: 'utah',
  vt: 'vermont', va: 'virginia', wa: 'washington', wv: 'west virginia', wi: 'wisconsin', wy: 'wyoming',
  // Countries
  uk: 'united kingdom', gb: 'united kingdom', usa: 'united states', us: 'united states', uae: 'united arab emirates',
};

const clean = (s: string) => s.trim().replace(/\.$/, '').toLowerCase();
const expand = (s: string) => ABBREVIATIONS[clean(s)] ?? s.trim().toLowerCase();

/** Splits "Edmonton AB" or "Winnipeg, MB, Canada" into the place name to search for and region hints to rank by. */
export function splitLocation(text: string): { name: string; hints: string[] } {
  const parts = text.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return { name: '', hints: [] };

  let name = parts[0];
  const hints: string[] = [];
  const tokens = name.split(/\s+/);
  const last = tokens[tokens.length - 1];
  if (tokens.length >= 2 && ABBREVIATIONS[clean(last)]) {
    name = tokens.slice(0, -1).join(' ');
    hints.push(ABBREVIATIONS[clean(last)]);
  }
  for (const p of parts.slice(1)) hints.push(expand(p));
  return { name, hints };
}

const REGIONS = new Set(Object.values(ABBREVIATIONS));

/** Splits off a state, province or country typed in full with no comma: "La Crosse Wisconsin". */
export function splitTrailingRegion(name: string): { name: string; region: string } | null {
  const tokens = name.split(/\s+/);
  // Start at 1 so a place name is always left over; the longest ending wins ("West Virginia", not "Virginia").
  for (let i = 1; i < tokens.length; i++) {
    const region = clean(tokens.slice(i).join(' '));
    if (REGIONS.has(region)) return { name: tokens.slice(0, i).join(' '), region };
  }
  return null;
}

/** "LaCrosse" -> "La Crosse". Null when the name doesn't start with a joined "La" or "Le". */
export function spacedName(name: string): string | null {
  const m = /^(la|le)(\p{L}{3,}.*)$/iu.exec(name);
  return m ? `${m[1]} ${m[2]}` : null;
}

const VOWELS = 'aeiouy';

/**
 * Likely spellings of a misspelled place: swapped vowels ("Winnepeg"), missing or extra double letters
 * ("Winipeg", "Vancouvver"). The place search does not forgive typos, so these are tried one by one.
 */
export function spellingVariants(name: string, max = 40): string[] {
  const out = new Set<string>();
  const chars = Array.from(name);
  const add = (s: string) => {
    if (s !== name && s.length >= 3) out.add(s);
  };
  const isLetter = (c: string) => c.toLowerCase() !== c.toUpperCase();

  chars.forEach((c, i) => {
    if (!VOWELS.includes(c.toLowerCase())) return;
    for (const v of VOWELS) {
      if (v === c.toLowerCase()) continue;
      const sub = c === c.toUpperCase() ? v.toUpperCase() : v;
      add([...chars.slice(0, i), sub, ...chars.slice(i + 1)].join(''));
    }
  });
  chars.forEach((c, i) => {
    if (isLetter(c) && chars[i + 1] !== undefined && chars[i + 1].toLowerCase() === c.toLowerCase()) {
      add([...chars.slice(0, i), ...chars.slice(i + 1)].join(''));
    }
  });
  chars.forEach((c, i) => {
    const lower = c.toLowerCase();
    if (isLetter(c) && !VOWELS.includes(lower) && chars[i + 1]?.toLowerCase() !== lower) {
      add([...chars.slice(0, i + 1), c.toLowerCase(), ...chars.slice(i + 1)].join(''));
    }
  });
  return [...out].slice(0, max);
}

export interface GeocodeResult {
  name: string;
  admin1?: string;
  country?: string;
  country_code?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

/** Orders search results so the ones matching the region hints come first. Drops results with no time zone. */
export function rankPlaces(results: GeocodeResult[], hints: string[]): Place[] {
  return results
    .filter((r) => r.timezone)
    .map((r, i) => {
      const hay = [r.admin1, r.country, r.country_code].filter(Boolean).join(' ').toLowerCase();
      const score = hints.reduce((n, h) => n + (hay.includes(h) ? 1 : 0), 0);
      return { r, score, i };
    })
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ r }) => ({
      label: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
      latitude: r.latitude,
      longitude: r.longitude,
      timezone: r.timezone as string,
    }));
}

/** True when there are no hints, or at least one result's region or country fits a hint. */
export function anyMatchesHint(results: GeocodeResult[], hints: string[]): boolean {
  if (hints.length === 0) return true;
  return results.some((r) => {
    const hay = [r.admin1, r.country, r.country_code].filter(Boolean).join(' ').toLowerCase();
    return hints.some((h) => hay.includes(h));
  });
}
