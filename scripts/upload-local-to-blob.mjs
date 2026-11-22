// One-time copy of the charts saved on this computer (.local-data) up to the Vercel Blob stores.
// Needs BLOB_PUBLIC_TOKEN (or BLOB_PUBLIC_READ_WRITE_TOKEN) and BLOB_PRIVATE_TOKEN (or BLOB_PRIVATE_READ_WRITE_TOKEN) in .env.local. Prints counts only, never names or dates.
//
// Usage: node scripts/upload-local-to-blob.mjs
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { put } from '@vercel/blob';

const env = await readFile('.env.local', 'utf8');
const tok = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(env)?.[1]?.trim().replace(/^["']|["']$/g, '');
const publicToken = tok('BLOB_PUBLIC_TOKEN') || tok('BLOB_PUBLIC_READ_WRITE_TOKEN');
const privateToken = tok('BLOB_PRIVATE_TOKEN') || tok('BLOB_PRIVATE_READ_WRITE_TOKEN');
if (!publicToken || !privateToken) throw new Error('Put BLOB_PUBLIC_TOKEN and BLOB_PRIVATE_TOKEN in .env.local first.');

async function copy(kind, prefix, access, token) {
  const dir = join('.local-data', kind);
  let n = 0;
  for (const f of (await readdir(dir)).filter((x) => x.endsWith('.json'))) {
    await put(`${prefix}/${f}`, await readFile(join(dir, f), 'utf8'), {
      access, token, contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true,
    });
    n++;
  }
  console.log(`${kind}: uploaded ${n}`);
}

await copy('public', 'charts', 'public', publicToken);
await copy('private', 'admin', 'private', privateToken);
