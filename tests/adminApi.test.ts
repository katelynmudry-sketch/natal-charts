import { describe, expect, it } from 'vitest';
import { errorText } from '../components/admin/api';

describe('errorText', () => {
  it('uses the server message when there is one', () => {
    expect(errorText(400, { error: 'Name is required.' })).toBe('Name is required.');
  });
  it('explains an ended session', () => {
    expect(errorText(401, {})).toMatch(/sign in again/i);
  });
  it('falls back to a status message when the body has no error', () => {
    expect(errorText(500, {})).toMatch(/failed .*500.*try again/i);
    expect(errorText(500, null)).toMatch(/try again/i);
  });
});
