import { describe, expect, it } from 'vitest';
import { birthLine } from '../lib/birthLine';

describe('birthLine', () => {
  it('formats date, a morning time and the place', () => {
    expect(birthLine({ date: '1988-07-04', time: '08:15', placeLabel: 'Toronto, Ontario, Canada' })).toEqual({
      date: 'July 4, 1988', time: '8:15 AM', place: 'Toronto, Ontario, Canada',
    });
  });
  it('handles noon, midnight and afternoon', () => {
    expect(birthLine({ date: '1990-01-15', time: '12:05', placeLabel: 'x' }).time).toBe('12:05 PM');
    expect(birthLine({ date: '1990-01-15', time: '00:30', placeLabel: 'x' }).time).toBe('12:30 AM');
    expect(birthLine({ date: '1990-01-15', time: '14:15', placeLabel: 'x' }).time).toBe('2:15 PM');
  });
  it('says the time is unknown when there is none', () => {
    expect(birthLine({ date: '1990-01-15', time: null, placeLabel: 'x' }).time).toBe('Birth time unknown');
  });
});
