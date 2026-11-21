import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkPassword, createSession, verifySession } from '../lib/auth';

beforeEach(() => {
  vi.stubEnv('ADMIN_PASSWORD', 'correct horse');
  vi.stubEnv('SESSION_SECRET', 'test-secret-value');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('checkPassword', () => {
  it('accepts the right password and rejects others', () => {
    expect(checkPassword('correct horse')).toBe(true);
    expect(checkPassword('wrong')).toBe(false);
    expect(checkPassword('')).toBe(false);
  });
  it('rejects everything when ADMIN_PASSWORD is not set', () => {
    vi.stubEnv('ADMIN_PASSWORD', '');
    expect(checkPassword('')).toBe(false);
    expect(checkPassword('anything')).toBe(false);
  });
});

describe('sessions', () => {
  it('verifies a fresh session', () => {
    expect(verifySession(createSession())).toBe(true);
  });
  it('rejects missing, garbage and tampered tokens', () => {
    expect(verifySession(undefined)).toBe(false);
    expect(verifySession('')).toBe(false);
    expect(verifySession('abc.def')).toBe(false);
    const t = createSession();
    const [exp, sig] = t.split('.');
    expect(verifySession(`${Number(exp) + 1000}.${sig}`)).toBe(false);
  });
  it('rejects a token signed with a different secret', () => {
    const t = createSession();
    vi.stubEnv('SESSION_SECRET', 'other-secret');
    expect(verifySession(t)).toBe(false);
  });
  it('expires after 30 days', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-21T00:00:00Z'));
    const t = createSession();
    vi.setSystemTime(new Date('2026-12-20T00:00:00Z'));
    expect(verifySession(t)).toBe(true);
    vi.setSystemTime(new Date('2026-12-22T00:00:00Z'));
    expect(verifySession(t)).toBe(false);
  });
  it('refuses to create or verify sessions when no secret is set', () => {
    vi.stubEnv('SESSION_SECRET', '');
    expect(() => createSession()).toThrow();
    expect(verifySession('1.abc')).toBe(false);
  });
});
