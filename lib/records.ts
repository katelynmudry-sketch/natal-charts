import type { Chart } from './astro/chart';
import { displayName } from './names';

export interface HerbalAlly {
  text: string;
  link: string;
}

/** Full details. Stored privately, readable only through the password-checked admin routes. */
export interface PrivateRecord {
  slug: string;
  initials: string;
  fullName: string;
  contact: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, or null when unknown */
  time: string | null;
  location: string;
  placeLabel: string;
  latitude: number;
  longitude: number;
  zone: string;
  paid: true;
  event: string;
  herbalAlly: HerbalAlly;
  createdAt: string;
  updatedAt: string;
}

/** What a student's public link shows. No birth data, no contact, no full name. */
export interface PublicChart {
  slug: string;
  displayName: string;
  event: string;
  createdAt: string;
  chart: Chart;
  herbalAlly: HerbalAlly;
}

export function toPublicChart(rec: PrivateRecord, chart: Chart): PublicChart {
  return {
    slug: rec.slug,
    displayName: displayName(rec.fullName),
    event: rec.event,
    createdAt: rec.createdAt,
    chart,
    herbalAlly: rec.herbalAlly,
  };
}

const PRIVATE_KEYS = new Set([
  'date', 'dob', 'birthdate', 'time', 'location', 'placelabel', 'latitude', 'longitude',
  'zone', 'contact', 'fullname', 'email', 'phone',
]);

/** Throws if a private-looking key appears anywhere in the payload. A guard against future mistakes. */
export function assertPublicSafe(payload: unknown, path = 'payload'): void {
  if (Array.isArray(payload)) {
    payload.forEach((v, i) => assertPublicSafe(v, `${path}[${i}]`));
  } else if (payload && typeof payload === 'object') {
    for (const [k, v] of Object.entries(payload)) {
      if (PRIVATE_KEYS.has(k.toLowerCase())) throw new Error(`Private field "${k}" is not allowed in a public chart (${path}).`);
      assertPublicSafe(v, `${path}.${k}`);
    }
  }
}
