import { describe, expect, it } from 'vitest';
import { printTitle } from '../lib/printTitle';

describe('printTitle', () => {
  it('names a single person print by their initials so Save as PDF gives MS.pdf', () => {
    expect(printTitle('MS')).toBe('MS');
  });
  it('uses a general name for the whole class', () => {
    expect(printTitle(null)).toBe('Class charts');
  });
  it('strips characters that are not safe in a file name', () => {
    expect(printTitle('M/S:*')).toBe('MS');
  });
});
