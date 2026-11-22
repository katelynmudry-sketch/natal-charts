import { degreeInSign, norm360, signOf, type Sign } from './util';
import { wholeSignHouse } from './houses';

/** A lunar node placement. Same shape as a planet entry, minus the retrograde flag (the mean node always moves backward). */
export interface NodePosition {
  /** Tropical ecliptic longitude, 0..360. */
  lon: number;
  sign: Sign;
  /** Degree inside the sign, 0..30. */
  degree: number;
  /** Whole sign house, or null when the birth time is unknown. */
  house: number | null;
}

export interface LunarNodes {
  north: NodePosition;
  south: NodePosition;
}

const J2000_JD = 2451545.0;
const UNIX_EPOCH_JD = 2440587.5;

/** Mean longitude of the Moon's ascending node (the mean North Node), 0..360. Meeus, Astronomical Algorithms, ch. 47. */
export function meanNorthNode(date: Date): number {
  const jd = date.getTime() / 86400000 + UNIX_EPOCH_JD;
  const T = (jd - J2000_JD) / 36525;
  return norm360(125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000);
}

/** Mean North Node and South Node. House numbers need the Rising longitude (timed charts only). */
export function lunarNodes(date: Date, ascLon: number | null): LunarNodes {
  const place = (lon: number): NodePosition => ({
    lon,
    sign: signOf(lon),
    degree: degreeInSign(lon),
    house: ascLon === null ? null : wholeSignHouse(lon, ascLon),
  });
  const north = meanNorthNode(date);
  return { north: place(north), south: place(norm360(north + 180)) };
}
