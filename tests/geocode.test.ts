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
  it.each(['Creston, BC', 'Creston BC', 'Creston'])(
    'finds a town listed after ten same-named places from "%s"',
    async (typed) => {
      const american = Array.from({ length: 10 }, (_, i) => place('Creston', `State ${i}`));
      const canadian = { ...place('Creston', 'British Columbia'), country: 'Canada', country_code: 'CA' };
      // Like Open-Meteo, return no more results than the request's count asks for.
      vi.stubGlobal('fetch', async (url: string) => {
        const count = Number(new URL(url).searchParams.get('count'));
        return { ok: true, json: async () => ({ results: [...american, canadian].slice(0, count) }) };
      });
      const labels = (await searchPlaces(typed)).map((p) => p.label);
      const wanted = 'Creston, British Columbia, Canada';
      if (typed === 'Creston') expect(labels).toContain(wanted);
      else expect(labels[0]).toBe(wanted);
    },
  );
  it.each(['Creston, BC', 'creston bc', 'Creston British Columbia'])(
    'sends the province to the service with the town for "%s"',
    async (typed) => {
      const canadian = { ...place('Creston', 'British Columbia'), country: 'Canada', country_code: 'CA' };
      // Only the full "town, province" search knows this town here.
      vi.stubGlobal('fetch', async (url: string) => {
        const name = new URL(url).searchParams.get('name')!.toLowerCase();
        return { ok: true, json: async () => ({ results: name === 'creston, british columbia' ? [canadian] : [] }) };
      });
      expect((await searchPlaces(typed))[0].label).toBe('Creston, British Columbia, Canada');
    },
  );
  it('searches the town alone when the search with the region finds nothing', async () => {
    stub();
    expect((await searchPlaces('Port Washington, UK'))[0].label).toBe('Port Washington, New York, United States');
  });
  it('does not split a town whose name ends in a state', async () => {
    stub();
    expect((await searchPlaces('Port Washington'))[0].label).toBe('Port Washington, New York, United States');
  });
});
