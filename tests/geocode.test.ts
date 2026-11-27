import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchPlaces } from '../lib/geo/geocode';

const place = (name: string, admin1: string) => ({
  name, admin1, country: 'United States', country_code: 'US', latitude: 1, longitude: 2, timezone: 'America/Chicago',
});

/** Answers the way Open-Meteo does for these names: exact spacing matters, and a state in the name finds nothing. */
const API: Record<string, ReturnType<typeof place>[]> = {
  'la crosse': [place('La Crosse', 'Wisconsin'), place('La Crosse', 'Kansas')],
  lacrosse: [place('La Crosse', 'Indiana'), place('LaCrosse', 'Arkansas')],
  'port washington': [place('Port Washington', 'New York')],
};

afterEach(() => vi.unstubAllGlobals());

const stub = () =>
  vi.stubGlobal('fetch', async (url: string) => {
    const name = new URL(url).searchParams.get('name')!.toLowerCase();
    return { ok: true, json: async () => ({ results: API[name] }) };
  });

describe('searchPlaces', () => {
  it.each(['La Crosse Wisconsin', 'la crosse wisconsin', 'LaCrosse Wisconsin', 'lacrosse, WI', 'Lacrosse WI', 'LaCrosse'])(
    'finds La Crosse, Wisconsin from "%s"',
    async (typed) => {
      stub();
      expect((await searchPlaces(typed))[0].label).toBe('La Crosse, Wisconsin, United States');
    },
  );
  it('does not split a town whose name ends in a state', async () => {
    stub();
    expect((await searchPlaces('Port Washington'))[0].label).toBe('Port Washington, New York, United States');
  });
});
