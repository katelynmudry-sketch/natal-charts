import { get, list, put } from '@vercel/blob';
import type { PrivateRecord, PublicChart } from './records';

export interface Store {
  putPublic(c: PublicChart): Promise<void>;
  getPublic(slug: string): Promise<PublicChart | null>;
  putPrivate(r: PrivateRecord): Promise<void>;
  getPrivate(slug: string): Promise<PrivateRecord | null>;
  listPrivate(): Promise<PrivateRecord[]>;
}

/** In-memory store for tests. */
export function memoryStore(): Store {
  const pub = new Map<string, PublicChart>();
  const priv = new Map<string, PrivateRecord>();
  const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
  return {
    async putPublic(c) { pub.set(c.slug, copy(c)); },
    async getPublic(slug) { const v = pub.get(slug); return v ? copy(v) : null; },
    async putPrivate(r) { priv.set(r.slug, copy(r)); },
    async getPrivate(slug) { const v = priv.get(slug); return v ? copy(v) : null; },
    async listPrivate() { return [...priv.values()].map(copy); },
  };
}

/**
 * Vercel Blob. Two stores: a public one for student charts and a private one for admin records.
 * Each has its own token (BLOB_PUBLIC_TOKEN, BLOB_PRIVATE_TOKEN).
 */
const publicToken = () => process.env.BLOB_PUBLIC_TOKEN;
const privateToken = () => process.env.BLOB_PRIVATE_TOKEN;

async function readJson<T>(pathname: string, access: 'public' | 'private', token: string | undefined): Promise<T | null> {
  const res = await get(pathname, { access, token, useCache: false });
  if (!res || res.statusCode !== 200) return null;
  return JSON.parse(await new Response(res.stream).text()) as T;
}

async function writeJson(pathname: string, value: unknown, access: 'public' | 'private', token: string | undefined) {
  await put(pathname, JSON.stringify(value), {
    access,
    token,
    contentType: 'application/json',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
  });
}

export const blobStore: Store = {
  putPublic: (c) => writeJson(`charts/${c.slug}.json`, c, 'public', publicToken()),
  getPublic: (slug) => readJson<PublicChart>(`charts/${slug}.json`, 'public', publicToken()),
  putPrivate: (r) => writeJson(`admin/${r.slug}.json`, r, 'private', privateToken()),
  getPrivate: (slug) => readJson<PrivateRecord>(`admin/${slug}.json`, 'private', privateToken()),
  async listPrivate() {
    const out: PrivateRecord[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: 'admin/', cursor, token: privateToken() });
      for (const b of page.blobs) {
        const rec = await readJson<PrivateRecord>(b.pathname, 'private', privateToken());
        if (rec) out.push(rec);
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return out;
  },
};
