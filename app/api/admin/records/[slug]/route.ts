import { NextResponse } from 'next/server';
import { handlers, type SaveItem } from '../../../../../lib/api';
import { isAdmin } from '../../../../../lib/session';
import { activeStore } from '../../../../../lib/store';

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await handlers(activeStore).getOne(await isAdmin(), slug);
  return NextResponse.json(r.body, { status: r.status });
}

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = (await request.json().catch(() => null)) as SaveItem | null;
  const r = await handlers(activeStore).saveOne(await isAdmin(), slug, item as SaveItem);
  return NextResponse.json(r.body, { status: r.status });
}
