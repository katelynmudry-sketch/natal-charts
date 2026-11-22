import { describe, expect, it } from 'vitest';
import { SIGNS, SIGN_SYMBOLS } from '../lib/astro/util';

describe('SIGN_SYMBOLS', () => {
  it('has one symbol for each of the 12 signs, in zodiac order', () => {
    expect(SIGNS.map((s) => SIGN_SYMBOLS[s].replace('︎', '')).join('')).toBe('♈♉♊♋♌♍♎♏♐♑♒♓');
  });
  it('asks for the plain symbol, never the colour emoji', () => {
    for (const s of SIGNS) {
      expect(SIGN_SYMBOLS[s]).toContain('︎');
      expect(SIGN_SYMBOLS[s]).not.toContain('️');
    }
  });
});
