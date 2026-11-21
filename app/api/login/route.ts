import { NextResponse } from 'next/server';
import { handlers } from '../../../lib/api';
import { SESSION_COOKIE } from '../../../lib/auth';
import { activeStore } from '../../../lib/store';

export async function POST(request: Request) {
  const { password } = (await request.json().catch(() => ({}))) as { password?: string };
  const result = handlers(activeStore).login(typeof password === 'string' ? password : '');
  const res = NextResponse.json(result.body, { status: result.status });
  if (result.token) {
    res.cookies.set(SESSION_COOKIE, result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 30 * 86400,
    });
  }
  return res;
}
