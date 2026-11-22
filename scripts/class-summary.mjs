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

// ---------- Extra stats ----------
const INNER = ['sun', 'moon', 'mercury', 'venus', 'mars'];
const MODES = ['Cardinal', 'Fixed', 'Mutable'];
const modeOf = (sign) => MODES[SIGNS.indexOf(sign) % 3];
const pad = (k, w = 12) => String(k).padEnd(w);
console.log('\n================ EXTRA STATS ================\n');

// Missing / thin elements per person
const zeroEl = tally(), oneEl = tally(), spread = tally();
let anyMissing = 0;
// Modalities, moon phases, sect, stars, sun/moon links, stelliums
const modes = tally(), phases = tally(), sectT = tally(), mStar = tally(), vStar = tally();
let mBeams = 0, vBeams = 0, sameSign = 0, sameEl = 0, compatEl = 0, sunRisingSame = 0, threeEls = 0;
const stellSigns = tally(), retroPer = tally();
let stelliumCharts = 0, biggestStellium = 0, maxEl = 0, noRetro = 0;
const peopleInSignInner = tally(), peopleInSignAll = tally();
const elMax = tally();
const compat = (a, b) => (a === b) || (['Fire', 'Air'].includes(a) && ['Fire', 'Air'].includes(b)) || (['Earth', 'Water'].includes(a) && ['Earth', 'Water'].includes(b));
for (const { chart } of charts) {
  const cnt = { Fire: 0, Earth: 0, Air: 0, Water: 0 };
  const bySign = {};
  for (const p of PLANETS) { cnt[elementOf(chart.planets[p].sign)]++; bySign[chart.planets[p].sign] = (bySign[chart.planets[p].sign] ?? 0) + 1; add(modes, modeOf(chart.planets[p].sign)); }
  if (chart.rising) cnt[elementOf(chart.rising.sign)]++;
  let miss = false;
  for (const e of ELEMENTS) { if (cnt[e] === 0) { add(zeroEl, e); miss = true; } if (cnt[e] === 1) add(oneEl, e); maxEl = Math.max(maxEl, cnt[e]); }
  if (miss) anyMissing++;
  add(spread, ELEMENTS.filter((e) => cnt[e] > 0).length);
  add(elMax, Math.max(...Object.values(cnt)));
  add(phases, chart.moonPhase.phase);
  if (chart.sect) add(sectT, chart.sect.isDay ? 'Day birth' : 'Night birth');
  add(mStar, chart.stars.mercury.star); add(vStar, chart.stars.venus.star);
  if (chart.stars.mercury.underBeams) mBeams++;
  if (chart.stars.venus.underBeams) vBeams++;
  const sun = chart.planets.sun.sign, moon = chart.planets.moon.sign;
  if (sun === moon) sameSign++;
  if (elementOf(sun) === elementOf(moon)) sameEl++;
  if (compat(elementOf(sun), elementOf(moon))) compatEl++;
  if (chart.rising) {
    if (chart.rising.sign === sun) sunRisingSame++;
    if (new Set([elementOf(sun), elementOf(moon), elementOf(chart.rising.sign)]).size === 3) threeEls++;
  }
  const big = Object.entries(bySign).filter(([, c]) => c >= 3);
  if (big.length) { stelliumCharts++; for (const [s, c] of big) { add(stellSigns, s); biggestStellium = Math.max(biggestStellium, c); } }
  const rc = ['mercury', 'venus', 'mars', 'jupiter', 'saturn'].filter((p) => chart.planets[p].retrograde).length;
  add(retroPer, rc); if (rc === 0) noRetro++;
  for (const s of SIGNS) {
    if (INNER.some((p) => chart.planets[p].sign === s) || chart.rising?.sign === s) add(peopleInSignInner, s);
    if (PLANETS.some((p) => chart.planets[p].sign === s) || chart.rising?.sign === s) add(peopleInSignAll, s);
  }
}
console.log(`PEOPLE MISSING AN ELEMENT (${PLANETS.length} planets${timed ? ' + rising when known' : ''}): ${anyMissing} of ${n}`);
console.log(`  Zero placements in: ${zeroEl.size ? line(zeroEl, n) : 'nobody'}`);
console.log(`  Exactly one placement in: ${oneEl.size ? line(oneEl, n) : 'nobody'}`);
console.log(`  Number of elements each person uses: ${line(new Map([...spread].map(([k, v]) => [`${k} elements`, v])), n)}`);
console.log(`  Most placements in a single element (per chart): ${line(new Map([...elMax].map(([k, v]) => [`${k}`, v])), n)}\n`);
console.log(`MODALITY across ${PLANETS.length} planets (${placements} placements):\n  ${line(modes, placements)}\n`);
console.log(`MOON PHASE AT BIRTH (${n} charts):\n  ${line(phases, n)}\n`);
console.log(`DAY OR NIGHT BIRTH (${timed} timed charts):\n  ${timed ? line(sectT, timed) : 'none'}\n`);
console.log(`MERCURY: ${line(mStar, n)}; within 15 degrees of the Sun: ${mBeams} of ${n}`);
console.log(`VENUS:   ${line(vStar, n)}; within 15 degrees of the Sun: ${vBeams} of ${n}\n`);
console.log(`SUN + MOON:\n  Same sign (born near a new moon): ${sameSign} of ${n}\n  Same element: ${sameEl} of ${n}\n  Compatible elements (Fire/Air or Earth/Water): ${compatEl} of ${n}\n`);
if (timed) console.log(`SUN SIGN = RISING SIGN: ${sunRisingSame} of ${timed}; Sun, Moon and Rising in three different elements: ${threeEls} of ${timed}\n`);
console.log(`STELLIUMS (3 or more of the ${PLANETS.length} planets in one sign):\n  ${stelliumCharts} of ${n} charts have one; biggest has ${biggestStellium} planets\n  Signs: ${stellSigns.size ? line(stellSigns, stelliumCharts) : 'none'}\n`);
console.log(`RETROGRADES per person (Mercury to Saturn):\n  ${line(new Map([...retroPer].sort((a, b) => a[0] - b[0]).map(([k, v]) => [`${k} retrograde`, v])), n)}\n  No retrogrades at all: ${noRetro} of ${n}\n`);
console.log('PER SIGN: how many people have an inner planet or rising there / any planet or rising there');
for (const s of SIGNS) console.log(`  ${pad(s)} inner+rising ${String(peopleInSignInner.get(s) ?? 0).padStart(2)} of ${n} | all ${PLANETS.length} planets+rising ${String(peopleInSignAll.get(s) ?? 0).padStart(2)} of ${n}`);
const everyone = SIGNS.filter((s) => (peopleInSignAll.get(s) ?? 0) === n);
console.log(`\nSigns that EVERY person has something in: ${everyone.length ? everyone.join(', ') : 'none'}`);
