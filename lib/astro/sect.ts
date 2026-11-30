import * as Astronomy from 'astronomy-engine';
import { ascendant } from './ascendant';
import { longitude, type PlanetId } from './positions';
import { norm360 } from './util';

const NEAR_HORIZON_DEG = 1;

export interface Sect {
  isDay: boolean;
  sunAltitude: number;
  nearHorizon: boolean;
  allyPlanet: PlanetId;
  teacherPlanet: PlanetId;
  dayTeam: PlanetId[];
  nightTeam: PlanetId[];
}

export function sunAltitude(date: Date, latitude: number, eastLongitude: number): number {
  const observer = new Astronomy.Observer(latitude, eastLongitude, 0);
  const eq = Astronomy.Equator(Astronomy.Body.Sun, date, observer, true, true);
  return Astronomy.Horizon(date, observer, eq.ra, eq.dec).altitude;
}

/** A day chart means the Sun is above the Ascendant-Descendant axis (houses 7 to 12 side). */
function isAboveHorizon(sunLon: number, ascLon: number): boolean {
  return norm360(sunLon - ascLon) >= 180;
}

/** Whether the Sun sits on the rising or setting side of the chart. */
export function horizonEvent(sunLon: number, ascLon: number): 'sunrise' | 'sunset' {
  const past = norm360(sunLon - ascLon);
  return past < 90 || past >= 270 ? 'sunrise' : 'sunset';
}

/**
 * Mercury joins the day team as a morning star, the night team as an evening star.
 * `mercuryIsMorning` comes from visibility.ts. `altitude` only drives the near-horizon note.
 */
export function sectFromPositions(sunLon: number, ascLon: number, altitude: number, mercuryIsMorning: boolean): Sect {
  const isDay = isAboveHorizon(sunLon, ascLon);
  const dayTeam: PlanetId[] = ['sun', 'jupiter', 'saturn'];
  const nightTeam: PlanetId[] = ['moon', 'venus', 'mars'];
  (mercuryIsMorning ? dayTeam : nightTeam).push('mercury');
  return {
    isDay,
    sunAltitude: altitude,
    nearHorizon: Math.abs(altitude) <= NEAR_HORIZON_DEG,
    allyPlanet: isDay ? 'jupiter' : 'venus',
    teacherPlanet: isDay ? 'mars' : 'saturn',
    dayTeam,
    nightTeam,
  };
}

export function sect(date: Date, latitude: number, eastLongitude: number, mercuryIsMorning: boolean): Sect {
  return sectFromPositions(
    longitude('sun', date),
    ascendant(date, latitude, eastLongitude),
    sunAltitude(date, latitude, eastLongitude),
    mercuryIsMorning,
  );
}
