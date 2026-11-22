import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySession } from './auth';

/** True when the request carries a valid admin session cookie. Server only. */
export async function isAdmin(): Promise<boolean> {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}
