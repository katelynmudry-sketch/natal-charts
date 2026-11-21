import { NextResponse } from 'next/server';
import { handlers, type SaveItem } from '../../../../lib/api';
import { isAdmin } from '../../../../lib/session';
import { activeStore } from '../../../../lib/store';

export async function GET() {
  const r = await handlers(activeStore).list(await isAdmin());
  return NextResponse.json(r.body, { status: r.status });
}

export async function PUT(request: Request) {
  const { records } = (await request.json().catch(() => ({}))) as { records?: SaveItem[] };
  const r = await handlers(activeStore).save(await isAdmin(), records ?? []);
  return NextResponse.json(r.body, { status: r.status });
}
