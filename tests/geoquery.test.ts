import { describe, expect, it } from 'vitest';
import { rankPlaces, spellingVariants, splitLocation } from '../lib/geo/query';

describe('splitLocation', () => {
  it('reads a province abbreviation without a comma', () => {
    expect(splitLocation('Edmonton AB')).toEqual({ name: 'Edmonton', hints: ['alberta'] });
    expect(splitLocation('winnepeg MB')).toEqual({ name: 'winnepeg', hints: ['manitoba'] });
  });
  it('reads abbreviations between commas', () => {
    expect(splitLocation('Winnipeg, MB')).toEqual({ name: 'Winnipeg', hints: ['manitoba'] });
    expect(splitLocation('Toronto, ON, Canada')).toEqual({ name: 'Toronto', hints: ['ontario', 'canada'] });
  });
  it('keeps full names as hints', () => {
    expect(splitLocation('Toronto, Ontario, Canada')).toEqual({ name: 'Toronto', hints: ['ontario', 'canada'] });
  });
  it('reads US states and country shortcuts', () => {
    expect(splitLocation('Portland OR').hints).toEqual(['oregon']);
    expect(splitLocation('Leeds UK')).toEqual({ name: 'Leeds', hints: ['united kingdom'] });
  });
  it('keeps multi-word names and apostrophes', () => {
    expect(splitLocation("St. John's NL")).toEqual({ name: "St. John's", hints: ['newfoundland and labrador'] });
  });
  it('has no hints for a bare name', () => {
    expect(splitLocation('Toronto')).toEqual({ name: 'Toronto', hints: [] });
    expect(splitLocation('  ')).toEqual({ name: '', hints: [] });
  });
});

describe('spellingVariants', () => {
  it('finds the usual vowel slips', () => {
    expect(spellingVariants('winnepeg')).toContain('winnipeg');
    expect(spellingVariants('Edmonten')).toContain('Edmonton');
    expect(spellingVariants('Calgery')).toContain('Calgary');
  });
  it('finds doubled and missing double letters', () => {
    expect(spellingVariants('winipeg')).toContain('winnipeg');
    expect(spellingVariants('Vancouvver')).toContain('Vancouver');
  });
  it('never repeats the original and stays small', () => {
    const v = spellingVariants('winnepeg');
    expect(v).not.toContain('winnepeg');
    expect(new Set(v).size).toBe(v.length);
    expect(v.length).toBeLessThanOrEqual(40);
  });
});

describe('rankPlaces', () => {
  const results = [
    { name: 'Edmonton', admin1: 'Kentucky', country: 'United States', country_code: 'US', latitude: 1, longitude: 2, timezone: 'America/Chicago' },
    { name: 'Edmonton', admin1: 'Alberta', country: 'Canada', country_code: 'CA', latitude: 3, longitude: 4, timezone: 'America/Edmonton' },
    { name: 'Edmonton', admin1: 'England', country: 'United Kingdom', country_code: 'GB', latitude: 5, longitude: 6 },
  ];
  it('puts the region that matches the hint first and drops results without a time zone', () => {
    const ranked = rankPlaces(results, ['alberta']);
    expect(ranked[0].label).toBe('Edmonton, Alberta, Canada');
    expect(ranked).toHaveLength(2);
  });
  it('keeps the original order when there are no hints', () => {
    expect(rankPlaces(results, [])[0].label).toBe('Edmonton, Kentucky, United States');
  });
});

import { anyMatchesHint } from '../lib/geo/query';

describe('anyMatchesHint', () => {
  const italy = [{ name: 'Taranto', admin1: 'Apulia', country: 'Italy', country_code: 'IT', latitude: 1, longitude: 2, timezone: 'Europe/Rome' }];
  const ontario = [{ name: 'Toronto', admin1: 'Ontario', country: 'Canada', country_code: 'CA', latitude: 3, longitude: 4, timezone: 'America/Toronto' }];
  it('is true with no hints, or when a result fits a hint', () => {
    expect(anyMatchesHint(italy, [])).toBe(true);
    expect(anyMatchesHint(ontario, ['ontario'])).toBe(true);
  });
  it('is false when no result fits the hints', () => {
    expect(anyMatchesHint(italy, ['ontario'])).toBe(false);
  });
});
