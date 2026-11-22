// Class-wide natal chart summary. Prints ONLY aggregate counts: no names, slugs, dates or places.
// It reads each chart's calculated placements (signs) and nothing else.
//
// Usage (from the natal-charts folder):
//   node scripts/class-summary.mjs                 -> reads .local-data/public
//   node scripts/class-summary.mjs --blob          -> reads the public Vercel Blob store (needs BLOB_PUBLIC_TOKEN in .env.local)
//   node scripts/class-summary.mjs --event "Name"  -> only charts whose event matches
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const ELEMENTS = ['Fire', 'Earth', 'Air', 'Water'];
const ALL = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
// Uranus, Neptune and Pluto are left out by default (generational). Pass --with-outer to include them.
const PLANETS = process.argv.includes('--with-outer') ? ALL : ALL.slice(0, 7);
const elementOf = (sign) => ELEMENTS[SIGNS.indexOf(sign) % 4];

const args = process.argv.slice(2);
const useBlob = args.includes('--blob');
const eventIdx = args.indexOf('--event');
const eventFilter = eventIdx >= 0 ? args[eventIdx + 1] : null;

async function loadLocal() {
  const dir = join('.local-data', 'public');
  const out = [];
  for (const f of (await readdir(dir)).filter((n) => n.endsWith('.json'))) {
    out.push(JSON.parse(await readFile(join(dir, f), 'utf8')));
  }
  return out;
}

async function loadBlob() {
  const env = await readFile('.env.local', 'utf8');
  const token = /^BLOB_PUBLIC_TOKEN=(.*)$/m.exec(env)?.[1]?.trim().replace(/^["']|["']$/g, '');
  if (!token) throw new Error('BLOB_PUBLIC_TOKEN not found in .env.local');
  const { get, list } = await import('@vercel/blob');
  const out = [];
  let cursor;
  do {
    const page = await list({ prefix: 'charts/', cursor, token });
    for (const b of page.blobs) {
      const res = await get(b.pathname, { access: 'public', token, useCache: false });
      if (res && res.statusCode === 200) out.push(JSON.parse(await new Response(res.stream).text()));
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

const tally = () => new Map();
const add = (m, k, n = 1) => m.set(k, (m.get(k) ?? 0) + n);
const sorted = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
const line = (m, total) => sorted(m).map(([k, v]) => `${k} ${v} (${Math.round((v / total) * 100)}%)`).join(', ');

let charts = useBlob ? await loadBlob() : await loadLocal();
if (eventFilter) charts = charts.filter((c) => c.event === eventFilter);
charts = charts.filter((c) => c.chart);
const n = charts.length;
if (n === 0) { console.log('No charts found.'); process.exit(0); }

const bySignAll = tally();
const byElementAll = tally();
const perPlanetSign = Object.fromEntries(PLANETS.map((p) => [p, tally()]));
const perPlanetElement = Object.fromEntries(PLANETS.map((p) => [p, tally()]));
const rising = tally();
const dominantElement = tally(); // charts where the element is (jointly) most placed
const dignified = tally();
const ruler = tally();
const retro = tally();
let timed = 0;

for (const { chart } of charts) {
  const counts = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
  for (const p of PLANETS) {
    const pl = chart.planets[p];
    add(bySignAll, pl.sign);
    add(byElementAll, elementOf(pl.sign));
    add(perPlanetSign[p], pl.sign);
    add(perPlanetElement[p], elementOf(pl.sign));
    counts[elementOf(pl.sign)]++;
    if (pl.retrograde) add(retro, p);
  }
  if (chart.rising) { timed++; add(rising, chart.rising.sign); counts[elementOf(chart.rising.sign)]++; }
  const max = Math.max(...Object.values(counts));
  for (const e of ELEMENTS) if (counts[e] === max) add(dominantElement, e);
  add(dignified, chart.dignified.planet);
  if (chart.chartRuler) add(ruler, chart.chartRuler.planet);
}

const placements = n * PLANETS.length;
console.log(`PER SIGN: planets, rising, combined, and which planets (${n} charts)`);
const signRows = SIGNS.map((s) => {
  const which = PLANETS.map((p) => [p, perPlanetSign[p].get(s) ?? 0]).filter(([, c]) => c > 0);
  const pl = bySignAll.get(s) ?? 0;
  const ri = rising.get(s) ?? 0;
  return { s, pl, ri, tot: pl + ri, which };
});
for (const r of signRows) {
  console.log(`  ${r.s.padEnd(12)} planets ${String(r.pl).padStart(2)} | rising ${r.ri} | total ${String(r.tot).padStart(2)} | ${r.which.map(([p, c]) => `${p} ${c}`).join(', ') || '-'}`);
}
console.log('');
console.log(`CLASS SUMMARY  (${n} charts, ${timed} with a known birth time)\n`);
console.log(`ELEMENTS across ${PLANETS.length} planets (${placements} placements):\n  ${line(byElementAll, placements)}\n`);
console.log(`SIGNS across ${PLANETS.length} planets:\n  ${line(bySignAll, placements)}\n`);
console.log('BY PLANET (signs, then element):');
for (const p of PLANETS) {
  console.log(`  ${p.padEnd(8)} ${line(perPlanetSign[p], n)}`);
  console.log(`  ${''.padEnd(8)} elements: ${line(perPlanetElement[p], n)}`);
}
console.log(`\nRISING (${timed} timed charts):\n  ${timed ? line(rising, timed) : 'none'}\n`);
console.log(`DOMINANT ELEMENT per chart (ties count for each; ${n} charts):\n  ${line(dominantElement, n)}\n`);
console.log(`MOST DIGNIFIED planet per chart:\n  ${line(dignified, n)}\n`);
console.log(`CHART RULER (${timed} timed charts):\n  ${timed ? line(ruler, timed) : 'none'}\n`);
console.log(`RETROGRADE counts (charts with that planet retrograde, of ${n}):\n  ${retro.size ? line(retro, n) : 'none'}`);
