// Where the class was born: counts by state/province and country ONLY.
// Reads private records but prints no names, dates, cities or coordinates.
//
// Usage: node scripts/class-places.mjs            -> reads .local-data/private
//        node scripts/class-places.mjs --blob     -> private Vercel Blob store (needs BLOB_PRIVATE_TOKEN in .env.local)
//        node scripts/class-places.mjs --event "Name"
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const args = process.argv.slice(2);
const eventIdx = args.indexOf('--event');
const eventFilter = eventIdx >= 0 ? args[eventIdx + 1] : null;

async function loadLocal() {
  const dir = join('.local-data', 'private');
  const out = [];
  for (const f of (await readdir(dir)).filter((n) => n.endsWith('.json'))) out.push(JSON.parse(await readFile(join(dir, f), 'utf8')));
  return out;
}

async function loadBlob() {
  const env = await readFile('.env.local', 'utf8');
  const token = /^BLOB_PRIVATE_TOKEN=(.*)$/m.exec(env)?.[1]?.trim().replace(/^["']|["']$/g, '');
  if (!token) throw new Error('BLOB_PRIVATE_TOKEN not found in .env.local');
  const { get, list } = await import('@vercel/blob');
  const out = [];
  let cursor;
  do {
    const page = await list({ prefix: 'admin/', cursor, token });
    for (const b of page.blobs) {
      const res = await get(b.pathname, { access: 'private', token, useCache: false });
      if (res && res.statusCode === 200) out.push(JSON.parse(await new Response(res.stream).text()));
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

let recs = args.includes('--blob') ? await loadBlob() : await loadLocal();
if (eventFilter) recs = recs.filter((r) => r.event === eventFilter);
const n = recs.length;
if (!n) { console.log('No records found.'); process.exit(0); }

const add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
const countries = new Map();
const regions = new Map(); // "State, Country"
for (const r of recs) {
  const parts = String(r.placeLabel ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) { add(countries, '(unknown)'); continue; }
  const country = parts[parts.length - 1];
  add(countries, country);
  if (parts.length >= 3) add(regions, `${parts[parts.length - 2]}, ${country}`);
  else add(regions, `(no state listed), ${country}`);
}
const sorted = (m) => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
console.log(`BIRTHPLACES (${n} participants)\n`);
console.log('BY COUNTRY:');
for (const [k, v] of sorted(countries)) console.log(`  ${k}: ${v} (${Math.round((v / n) * 100)}%)`);
console.log('\nBY STATE / PROVINCE:');
for (const [k, v] of sorted(regions)) console.log(`  ${k}: ${v}`);
