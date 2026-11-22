import { describe, expect, it } from 'vitest';
import { displayName, initialsOf, uniqueInitials } from '../lib/names';

describe('displayName', () => {
  it('uses first name plus last initial', () => {
    expect(displayName('Maria Santos')).toBe('Maria S.');
  });
  it('trims and collapses spaces, and takes the last word as the last name', () => {
    expect(displayName('  Maria   de la Cruz ')).toBe('Maria C.');
  });
  it('keeps a single name as is', () => {
    expect(displayName('Cher')).toBe('Cher');
  });
  it('keeps hyphenated first names and apostrophes in last names', () => {
    expect(displayName("Anne-Marie O'Neil")).toBe('Anne-Marie O.');
  });
  it('throws on an empty name', () => {
    expect(() => displayName('   ')).toThrow();
  });
});

describe('initialsOf', () => {
  it('returns first and last initials, uppercase', () => {
    expect(initialsOf('maria santos')).toBe('MS');
  });
  it('returns one letter for a single name', () => {
    expect(initialsOf('Cher')).toBe('C');
  });
  it('handles non-Latin letters', () => {
    expect(initialsOf('Åsa Öberg')).toBe('ÅÖ');
  });
});

describe('uniqueInitials', () => {
  it('returns the initials when free', () => {
    expect(uniqueInitials('MS', new Set())).toBe('MS');
  });
  it('adds -2 then -3 on collisions', () => {
    expect(uniqueInitials('MS', new Set(['MS']))).toBe('MS-2');
    expect(uniqueInitials('MS', new Set(['MS', 'MS-2']))).toBe('MS-3');
  });
});

import { personKey } from '../lib/names';

describe('Last, First names', () => {
  it('swaps "Santos, Maria" so the public name is first name plus last initial', () => {
    expect(displayName('Santos, Maria')).toBe('Maria S.');
    expect(initialsOf('Santos, Maria')).toBe('MS');
  });
});

describe('personKey', () => {
  it('ignores case and repeated spaces', () => {
    expect(personKey('Maria  Santos', '1990-01-15')).toBe(personKey(' maria santos ', '1990-01-15'));
    expect(personKey('Maria Santos', '1990-01-15')).not.toBe(personKey('Maria Santos', '1990-01-16'));
  });
});
