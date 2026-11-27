// One-time copy of the charts saved on this computer (.local-data) up to the live site, through its admin login.
// Needs ADMIN_PASSWORD in .env.local (the same one the live site uses). Prints counts and the new links only.
// Each person gets a NEW link on the live site, so the local localhost links do not carry over.
//
// Usage: node scripts/upload-local-to-blob.mjs https://solarium-charts.vercel.app
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const base = (process.argv[2] || '').replace(/\/$/, '');
if (!base) throw new Error('Pass the live address, e.g. https://solarium-charts.vercel.app');
const env = await readFile('.env.local', 'utf8');
const password = /^ADMIN_PASSWORD=(.*)$/m.exec(env)?.[1]?.trim().replace(/^["']|["']$/g, '');
if (!password) throw new Error('ADMIN_PASSWORD not found in .env.local');

const login = await fetch(`${base}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) });
if (!login.ok) throw new Error(`Login failed (${login.status}). Is ADMIN_PASSWORD set on Vercel to the same password?`);
const cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');

const read = async (kind, f) => JSON.parse(await readFile(join('.local-data', kind, f), 'utf8'));
// Optional: ONLY=slug1,slug2 uploads just those local charts instead of all of them.
const only = process.env.ONLY ? process.env.ONLY.split(',').map((s) => `${s.trim()}.json`) : null;
const files = (await readdir(join('.local-data', 'private'))).filter((f) => f.endsWith('.json') && (!only || only.includes(f)));
const records = [];
for (const f of files) {
  const { slug, initials, createdAt, updatedAt, paid, ...record } = await read('private', f);
  const pub = await read('public', f);
  records.push({ record, chart: pub.chart });
}
const res = await fetch(`${base}/api/admin/records`, { method: 'PUT', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ records }) });
if (!res.ok) throw new Error(`Upload failed (${res.status}): ${await res.text()}`);
const saved = await res.json();
console.log(`Uploaded ${saved.length} charts.`);
for (const r of saved.sort((a, b) => a.initials.localeCompare(b.initials, undefined, { numeric: true }))) {
  console.log(`${r.initials}	${r.fullName}	${base}/c/${r.slug}`);
}
