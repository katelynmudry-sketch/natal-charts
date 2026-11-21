import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'natal_admin';
const SESSION_DAYS = 30;

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** Constant-time check against ADMIN_PASSWORD. False when the variable is not set. */
export function checkPassword(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return safeEqual(input, expected);
}

function sign(expiry: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET is not set.');
  return createHmac('sha256', secret).update(expiry).digest('hex');
}

/** "<expiry ms>.<signature>" valid for 30 days. */
export function createSession(): string {
  const expiry = String(Date.now() + SESSION_DAYS * 86400000);
  return `${expiry}.${sign(expiry)}`;
}

export function verifySession(token: string | undefined): boolean {
  if (!token || !process.env.SESSION_SECRET) return false;
  const [expiry, sig] = token.split('.');
  if (!expiry || !sig || !/^\d+$/.test(expiry)) return false;
  if (Number(expiry) < Date.now()) return false;
  return safeEqual(sig, sign(expiry));
}
