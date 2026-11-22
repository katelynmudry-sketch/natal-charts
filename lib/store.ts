import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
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

/** Files on disk, for running the app on this computer without Vercel. Never used in production. */
export function fileStore(dir: string): Store {
  const file = (kind: 'public' | 'private', slug: string) => {
    if (!/^[A-Za-z0-9_-]+$/.test(slug)) throw new Error('Bad slug.');
    return join(dir, kind, `${slug}.json`);
  };
  const write = async (kind: 'public' | 'private', slug: string, value: unknown) => {
    await mkdir(join(dir, kind), { recursive: true });
    await writeFile(file(kind, slug), JSON.stringify(value), 'utf8');
  };
  const read = async <T>(kind: 'public' | 'private', slug: string): Promise<T | null> => {
    try {
      return JSON.parse(await readFile(file(kind, slug), 'utf8')) as T;
    } catch {
      return null;
    }
  };
  return {
    putPublic: (c) => write('public', c.slug, c),
    getPublic: (slug) => read<PublicChart>('public', slug),
    putPrivate: (r) => write('private', r.slug, r),
    getPrivate: (slug) => read<PrivateRecord>('private', slug),
    async listPrivate() {
      let names: string[] = [];
      try {
        names = await readdir(join(dir, 'private'));
      } catch {
        return [];
      }
      const out: PrivateRecord[] = [];
      for (const n of names.filter((x) => x.endsWith('.json'))) {
        const rec = await read<PrivateRecord>('private', n.slice(0, -5));
        if (rec) out.push(rec);
      }
      return out;
    },
  };
}

/**
 * Vercel Blob. Two stores: a public one for student charts and a private one for admin records.
 * Each has its own token (BLOB_PUBLIC_TOKEN, BLOB_PRIVATE_TOKEN).
 */
// Connecting a store in the Vercel dashboard with the prefix BLOB_PUBLIC or BLOB_PRIVATE creates
// BLOB_PUBLIC_READ_WRITE_TOKEN / BLOB_PRIVATE_READ_WRITE_TOKEN, so those names work too.
const publicToken = () => process.env.BLOB_PUBLIC_TOKEN || process.env.BLOB_PUBLIC_READ_WRITE_TOKEN;
const privateToken = () => process.env.BLOB_PRIVATE_TOKEN || process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;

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

/**
 * The store the app uses. On Vercel it is Blob. Only when running `npm run dev` with no Blob tokens
 * does it fall back to files in .local-data (git-ignored), so the app can be tried on this computer.
 */
export const activeStore: Store =
  process.env.NODE_ENV === 'development' && !privateToken() ? fileStore('.local-data') : blobStore;
