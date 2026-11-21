'use client';

import { useState } from 'react';
import { searchPlaces, type Place } from '../../lib/geo/geocode';

interface Props {
  /** Text to search for first, such as the spreadsheet's Location. */
  initialText: string;
  places: Place[];
  placeIndex: number;
  onPick: (places: Place[], index: number) => void;
}

/** Pick a place from matches, search again, or enter coordinates by hand. */
export default function PlaceEditor({ initialText, places, placeIndex, onPick }: Props) {
  const [text, setText] = useState(initialText);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [manual, setManual] = useState(false);
  const [lat, setLat] = useState('');
  const [lon, setLon] = useState('');
  const [zone, setZone] = useState('');

  async function find() {
    setSearching(true);
    setError('');
    try {
      const found = await searchPlaces(text);
      if (found.length === 0) setError('No places found. Try another spelling or enter coordinates.');
      else onPick(found, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Place lookup failed.');
    } finally {
      setSearching(false);
    }
  }

  function useManual() {
    const latitude = Number(lat);
    const longitude = Number(lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !zone.trim()) {
      setError('Enter a latitude, longitude (east is positive) and a time zone like America/Toronto.');
      return;
    }
    setError('');
    onPick([{ label: `${latitude}, ${longitude} (entered by hand)`, latitude, longitude, timezone: zone.trim() }], 0);
  }

  return (
    <div className="place-editor">
      <div className="row">
        <label>
          Place
          <input value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <button type="button" className="btn" onClick={find} disabled={searching || !text.trim()}>
          {searching ? 'Searching…' : 'Find'}
        </button>
      </div>
      {places.length > 0 && (
        <label>
          Match
          <select value={placeIndex} onChange={(e) => onPick(places, Number(e.target.value))}>
            {places.map((p, i) => (
              <option key={`${p.label}-${i}`} value={i}>{p.label} · {p.timezone}</option>
            ))}
          </select>
        </label>
      )}
      <label className="check">
        <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} />
        Enter coordinates myself
      </label>
      {manual && (
        <div className="row">
          <label>Latitude<input inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /></label>
          <label>Longitude<input inputMode="decimal" value={lon} onChange={(e) => setLon(e.target.value)} /></label>
          <label>Time zone<input value={zone} onChange={(e) => setZone(e.target.value)} placeholder="America/Toronto" /></label>
          <button type="button" className="btn" onClick={useManual}>Use these</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
