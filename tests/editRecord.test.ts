import { describe, expect, it } from 'vitest';
import { applyEdit } from '../lib/editRecord';
import type { PrivateRecord } from '../lib/records';

const rec: PrivateRecord = {
  slug: 'abcdefghijkl', initials: 'MS', fullName: 'Maria Santos', contact: 'x@example.com', date: '1990-01-15', time: '14:15',
  location: 'Toronto', placeLabel: 'Toronto, Ontario, Canada', latitude: 43.65, longitude: -79.38, zone: 'America/Toronto',
  paid: true, event: 'solarium', herbalAlly: { text: '', link: '' },
  createdAt: '2026-11-21T00:00:00.000Z', updatedAt: '2026-11-21T00:00:00.000Z',
};

describe('applyEdit', () => {
  it('applies changes and refreshes updatedAt', () => {
    const out = applyEdit(rec, { time: '09:30', fullName: 'Maria Santos-Lopez' }, new Date('2026-12-01T10:00:00Z'));
    expect(out.time).toBe('09:30');
    expect(out.fullName).toBe('Maria Santos-Lopez');
    expect(out.updatedAt).toBe('2026-12-01T10:00:00.000Z');
  });
  it('never changes slug, initials or createdAt, even if asked', () => {
    const out = applyEdit(rec, { slug: 'other', initials: 'ZZ', createdAt: '2000-01-01T00:00:00.000Z' });
    expect(out.slug).toBe('abcdefghijkl');
    expect(out.initials).toBe('MS');
    expect(out.createdAt).toBe('2026-11-21T00:00:00.000Z');
  });
  it('does not mutate the original', () => {
    applyEdit(rec, { time: null });
    expect(rec.time).toBe('14:15');
  });
});
