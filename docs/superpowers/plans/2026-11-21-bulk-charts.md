# Bulk charts, QR print sheet and admin editing: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upload a class spreadsheet, generate every paid student's chart, save each at a private random link with a QR code, and edit any record from phone or computer.

**Architecture:** Next.js (server mode, no static export) on Vercel. The browser parses the spreadsheet, geocodes and calculates charts using the existing `lib/astro` engine. A password-gated API stores two things per person in Vercel Blob: a public chart JSON and a private admin record. The public page `/c/{slug}` reads only the public JSON.

**Tech Stack:** Next.js 16 (read `node_modules/next/dist/docs/` first, per `AGENTS.md`), React 19, TypeScript, vitest, `@vercel/blob`, `nanoid`, `qrcode`, SheetJS `xlsx`, existing `astronomy-engine` and `luxon`.

**Spec:** `docs/superpowers/specs/2026-11-21-bulk-charts-design.md`

## Global Constraints

- No AI sees real birth data or contact info. All tests use made-up rows only (for example "Test Person One", "Maria Santos"). Never open or paste Katelyn's real spreadsheet.
- Public chart JSON contains only: `slug`, `displayName` (first name plus last initial), `event`, `createdAt`, `chart` (the `Chart` object), `herbalAlly`. It never contains birth date, time, place, contact or full name.
- Private record path is separate from the public path and is readable only through routes that check the admin cookie.
- Slug: at least 10 characters, URL-safe, random (`nanoid`). The slug is not the initials.
- File and label name is the person's initials (`MS`); collisions become `MS-2`, `MS-3`.
- Only rows where Paid is `Y`, `y` or `yes` (case-insensitive) are processed.
- Ambiguous text dates (such as `03/04/1990`) are flagged for confirmation, never guessed.
- Unknown or blank time follows the existing noon, signs-only behavior.
- `ADMIN_PASSWORD` is typed by Katelyn into Vercel. Never ask for it, print it or write it to a file.
- Chart pages carry `<meta name="robots" content="noindex">`.
- Copy style: contractions, no em dashes, sentence case headings, numbers as digits.

## Review Focus

1. A one-word name ("Cher") or a name with extra spaces, a particle ("Maria de la Cruz") or a hyphen: display name and initials must stay sensible ("Cher", "Maria C.", never empty or "undefined").
2. Excel gives a date as a serial number or a time as a fraction of a day, and people type `2:15 PM`, `14:15`, `unknown` or leave time blank: all must parse or produce a clear row error.
3. Re-uploading the same spreadsheet must update the existing records (same slug, same QR), not create duplicates.
4. One bad row (place not found, bad date, geocoder error) must not block the other rows.
5. Private routes with no cookie, a bad cookie or a wrong password return 401 and leak nothing. A public save payload containing `dob`, `time`, `location` or `contact` is rejected.

---

## File structure

- `lib/names.ts`: display name, initials, unique initials.
- `lib/excel/parse.ts`: spreadsheet rows to typed rows plus row errors.
- `lib/records.ts`: `PrivateRecord`, `PublicChart` types, `toPublicChart`, `assertPublicSafe`.
- `lib/auth.ts`: password check, signed session cookie.
- `lib/store.ts`: Blob read and write behind a small interface so tests can use an in-memory fake.
- `lib/links.ts`: links CSV.
- `app/api/login/route.ts`, `app/api/admin/records/route.ts`, `app/api/admin/records/[slug]/route.ts`.
- `app/c/[slug]/page.tsx`: public chart page.
- `app/admin/page.tsx` plus `components/admin/*`: login, upload, review, list, edit.
- `app/admin/print/page.tsx`: print view and class sheet. `components/Qr.tsx`.
- `tests/*.test.ts`: one test file per lib module and per route.

---

### Task 1: Vercel project and server mode

**Files:**
- Modify: `next.config.mjs`, `package.json`, `.gitignore`
- Delete (after Task 1 deploy works and Katelyn confirms): `.github/workflows/pages.yml`

**Interfaces:**
- Produces: a live Vercel project connected to the GitHub repo, a Blob store (public) and a second private Blob store, env vars `BLOB_READ_WRITE_TOKEN` (and the private store's token) set by Vercel, `ADMIN_PASSWORD` set by Katelyn, `SESSION_SECRET` (random, generated server side by Vercel env).

- [ ] **Step 1:** Read the Next.js guides for route handlers, `cookies()`, dynamic routes and metadata in `node_modules/next/dist/docs/01-app/`. Note any API that differs from the usual (async `params`, async `cookies()`).
- [ ] **Step 2:** Remove `output: 'export'`, `basePath` and `trailingSlash` from `next.config.mjs`. Keep `images.unoptimized`. Run `npm run build` and `npm test`; both must pass.
- [ ] **Step 3:** Install `@vercel/blob nanoid qrcode xlsx` and `@types/qrcode`. For `xlsx`, use the official SheetJS tarball install from docs.sheetjs.com, not the outdated npm version. Check `@vercel/blob` docs for how to create a private-access store and which option makes a blob private.
- [ ] **Step 4:** With Katelyn's go-ahead (she has given it for the project), use the Vercel tools to create the project from `katelynmudry-sketch/natal-charts`, create the two Blob stores, and connect them. If Vercel can't see the repo, stop and tell Katelyn the one click she needs. Ask Katelyn to add `ADMIN_PASSWORD` in Vercel Settings, Environment Variables. Generate `SESSION_SECRET` as a random value without printing it.
- [ ] **Step 5:** Deploy. Expected: the existing single-person form loads at the Vercel URL.
- [ ] **Step 6:** Commit: `feat: move to Vercel server mode and add dependencies`.

### Task 2: Names and initials

**Files:** Create `lib/names.ts`; Test `tests/names.test.ts`

**Interfaces:**
- Produces: `displayName(full: string): string`, `initialsOf(full: string): string`, `uniqueInitials(initials: string, taken: ReadonlySet<string>): string`.

- [ ] **Step 1:** Write tests: `displayName('Maria Santos') === 'Maria S.'`; `displayName('  Maria   de la Cruz ') === 'Maria C.'`; `displayName('Cher') === 'Cher'`; `displayName('Anne-Marie O\'Neil') === 'Anne-Marie O.'`; `initialsOf('Maria Santos') === 'MS'`; `initialsOf('Cher') === 'C'`; `uniqueInitials('MS', new Set(['MS'])) === 'MS-2'`; `uniqueInitials('MS', new Set(['MS','MS-2'])) === 'MS-3'`; empty or whitespace name throws.
- [ ] **Step 2:** Run `npx vitest run tests/names.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3:** Implement the three functions. Last token is the last name. Uppercase initials, handle non-Latin letters with `Array.from`, not indexing.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: display names and initials`.

### Task 3: Spreadsheet parsing

**Files:** Create `lib/excel/parse.ts`; Test `tests/parse.test.ts`

**Interfaces:**
- Produces:
  - `interface ParsedRow { rowNumber: number; fullName: string; contact: string; date: string; dateAmbiguous: boolean; time: string | null; location: string }` (`date` is `YYYY-MM-DD`, `time` is `HH:mm` or null).
  - `interface RowError { rowNumber: number; message: string }`
  - `parseRows(raw: Record<string, unknown>[]): { rows: ParsedRow[]; errors: RowError[] }`. Headers are matched exactly as `Name`, `Contact`, `DOB`, `Time`, `Location`, `Paid Y/N`, trimmed and case-insensitive. Extra columns are ignored. Unpaid rows are skipped without error. `rowNumber` is the spreadsheet row (header is row 1).
  - `readWorkbook(file: ArrayBuffer): Record<string, unknown>[]` using SheetJS with `cellDates: false` so serials stay numbers.

- [ ] **Step 1:** Write tests with made-up rows: `2:15 PM` and `14:15` both give `14:15`; Excel time `0.59375` gives `14:15`; `unknown`, `UNKNOWN` and blank give `null`; DOB serial `32888` gives `1990-01-15`; `1990-01-15` text parses; `03/04/1990` gives `dateAmbiguous: true`; `15/04/1990` is unambiguous (day first impossible as month); Paid `no`, blank and `N` are skipped; Paid `YES` and `y` are kept; a row with a bad date lands in `errors` and the next good row still parses; a fully blank row is ignored without error.
- [ ] **Step 2:** Run the test. Expected: FAIL.
- [ ] **Step 3:** Implement. Excel serial to date uses the 1900 epoch (`25569` offset to Unix), no `Date` local-time conversion.
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: spreadsheet parsing`.

### Task 4: Record types, public-safety guard, links CSV

**Files:** Create `lib/records.ts`, `lib/links.ts`; Test `tests/records.test.ts`

**Interfaces:**
- Consumes: `Chart` from `lib/astro/chart.ts`, `displayName` from Task 2.
- Produces:
  - `interface PrivateRecord { slug: string; initials: string; fullName: string; contact: string; date: string; time: string | null; location: string; placeLabel: string; latitude: number; longitude: number; zone: string; paid: true; event: string; herbalAlly: { text: string; link: string }; createdAt: string; updatedAt: string }`
  - `interface PublicChart { slug: string; displayName: string; event: string; createdAt: string; chart: Chart; herbalAlly: { text: string; link: string } }`
  - `toPublicChart(rec: PrivateRecord, chart: Chart): PublicChart`
  - `assertPublicSafe(payload: unknown): void` throws if any key, at any depth, is one of `date`, `dob`, `time`, `location`, `placeLabel`, `latitude`, `longitude`, `zone`, `contact`, `fullName`, `email`, `phone`. (The `Chart` object must be checked: confirm in the test that a real `buildChart` output passes.)
  - `linksCsv(records: PrivateRecord[], origin: string): string` with header `Name,Contact,Link`, CSV-quoted, link `{origin}/c/{slug}`.

- [ ] **Step 1:** Write tests: `toPublicChart` output passes `assertPublicSafe`; `assertPublicSafe({ a: { dob: 'x' } })` throws; JSON round trip of a real `buildChart` result equals the original (it's stored as JSON); `linksCsv` quotes names containing commas and quotes.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. If the round trip test finds a non-JSON value (for example a `Date`), convert it in `toPublicChart` and rebuild on read, and note it in the commit.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: record types, privacy guard, links CSV`.

### Task 5: Auth and storage

**Files:** Create `lib/auth.ts`, `lib/store.ts`; Test `tests/auth.test.ts`, `tests/store.test.ts`

**Interfaces:**
- Produces:
  - `checkPassword(input: string): boolean` (constant-time compare against `process.env.ADMIN_PASSWORD`; false if unset).
  - `createSession(): string` and `verifySession(token: string | undefined): boolean` (HMAC-signed with `SESSION_SECRET`, expiry 30 days).
  - `SESSION_COOKIE = 'natal_admin'`.
  - `interface Store { putPublic(c: PublicChart): Promise<void>; getPublic(slug: string): Promise<PublicChart | null>; putPrivate(r: PrivateRecord): Promise<void>; getPrivate(slug: string): Promise<PrivateRecord | null>; listPrivate(): Promise<PrivateRecord[]> }`
  - `blobStore: Store` (real, `@vercel/blob`; public chart at `charts/{slug}.json`, private at `admin/{slug}.json` in the private store) and `memoryStore(): Store` for tests.

- [ ] **Step 1:** Write tests: right password true, wrong false, unset env false; a valid session verifies; a tampered token and an expired token fail; `memoryStore` round trips both record kinds and `listPrivate` returns all.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. `blobStore` is not unit tested; Task 11 checks it live.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: admin auth and storage`.

### Task 6: API routes

**Files:** Create `app/api/login/route.ts`, `app/api/admin/records/route.ts`, `app/api/admin/records/[slug]/route.ts`, `lib/api.ts`; Test `tests/api.test.ts`

**Interfaces:**
- Consumes: Tasks 2, 4, 5. Route handlers take a `Store` through a small factory in `lib/api.ts` (`handlers(store: Store)`) so tests inject `memoryStore`.
- Produces:
  - `POST /api/login` body `{ password }` sets the httpOnly, secure, sameSite cookie; 401 on wrong password.
  - `GET /api/admin/records` returns `PrivateRecord[]`.
  - `PUT /api/admin/records` body `{ records: { record: Omit<PrivateRecord,'slug'|'initials'|'createdAt'|'updatedAt'> & { slug?: string }; chart: Chart }[] }`. For each: reuse the slug if given, else reuse the slug of an existing record with the same `fullName` plus `date`, else mint a new `nanoid(12)` slug; assign `uniqueInitials` against all existing initials; write private record and public chart. Returns saved `PrivateRecord[]`.
  - `GET /api/admin/records/[slug]` and `PUT` for single edits (same upsert, slug and initials stay fixed).
  - All `/api/admin/*` return 401 without a valid cookie. The public chart payload passes `assertPublicSafe` or the request returns 400.

- [ ] **Step 1:** Write tests: no cookie gives 401 on every admin route; PUT with a new person creates both files and a slug of 10 or more URL-safe characters; PUT the same name and date again keeps the same slug and does not add a record; two people with initials `MS` get `MS` and `MS-2`; editing a name keeps slug and initials; a payload with a `dob` key inside `chart` is rejected with 400; the saved public JSON contains no private field (run `assertPublicSafe` on the stored value).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Use the async `cookies()` and `params` forms per the Next.js docs read in Task 1.
- [ ] **Step 4:** Run. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: admin API routes`.

### Task 7: Public chart page

**Files:** Create `app/c/[slug]/page.tsx`; reuse `ChartLayout`, `FeatureCards`, `Sidebar`, `Notes`, `Booking`; Test `tests/chartPage.test.ts` (loader function only)

**Interfaces:**
- Consumes: `blobStore.getPublic`.
- Produces: `loadChartPage(slug: string, store: Store): Promise<PublicChart | null>`; the page calls `notFound()` on null and sets `robots: { index: false, follow: false }`. Header shows `displayName`, never full name or birth data. Notes use `slug` as the storage key. `event` selects the config from `EVENTS`.

- [ ] **Step 1:** Write tests: existing slug returns the chart; unknown slug returns null.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the loader and the page. Some existing components may need `'use client'` if they use state; check each.
- [ ] **Step 4:** Run tests. Then `npm run build`. Expected: PASS, build succeeds.
- [ ] **Step 5:** Commit: `feat: public chart page`.

### Task 8: Admin page: login, upload, review, save

**Files:** Create `app/admin/page.tsx`, `components/admin/Login.tsx`, `components/admin/UploadReview.tsx`; Test `tests/batch.test.ts` for the pure helper

**Interfaces:**
- Consumes: `readWorkbook`, `parseRows`, `searchPlaces`, `buildChart`, `PUT /api/admin/records`.
- Produces: `lib/batch.ts` with `buildBatch(rows: ParsedRow[], geocode: (q: string) => Promise<Place[]>, event: string): Promise<{ items: BatchItem[] }>`, where `BatchItem` holds the parsed row, the chosen `Place`, alternative places, `status: 'ready' | 'needsReview' | 'error'`, the chart if calculated, and an error message. It processes rows one at a time with a short delay between geocoder calls, and one failing row becomes `status: 'error'` without throwing.

- [ ] **Step 1:** Write tests with a fake geocoder: a good row is `ready`; an ambiguous date or a place with several close matches is `needsReview`; a geocoder that throws for one row gives `error` for that row and `ready` for the others; blank time yields a chart with `timeKnown: false`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `lib/batch.ts`, then the admin UI: login form, file drop, review table (name, matched place with a dropdown of alternatives, manual lat/long/zone override, date and time editable, herbal ally text and link, event dropdown), "Save all" button that recalculates edited rows with `buildChart` and sends the batch. Rows still ambiguous or errored block saving until fixed or removed. Show the student signup line from the spec's Privacy model section as a copyable box on the admin screen so Katelyn can paste it into her signup form.
- [ ] **Step 4:** Run tests and `npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: admin upload, review and save`.

### Task 9: Edit from any device

**Files:** Create `components/admin/RecordList.tsx`, `components/admin/RecordEditor.tsx`; modify `app/admin/page.tsx`

**Interfaces:**
- Consumes: `GET /api/admin/records`, `PUT /api/admin/records/[slug]`.
- Produces: a record list (initials, display name, paid, link, open button) and an editor for full name, contact, date, time or unknown, place search, herbal ally, event. Saving recalculates with `buildChart` and keeps the slug. The layout must work at phone width (single column, 44px tap targets).

- [ ] **Step 1:** Write a test for `lib/editRecord.ts: applyEdit(rec: PrivateRecord, changes: Partial<PrivateRecord>): PrivateRecord` (keeps `slug`, `initials`, `createdAt`; updates `updatedAt`).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement `applyEdit` and the two components.
- [ ] **Step 4:** Run tests and build. Then open `/admin` on the dev server at a 390px viewport and confirm list and editor are usable.
- [ ] **Step 5:** Commit: `feat: edit saved charts from any device`.

### Task 10: Print view, class sheet, links CSV

**Files:** Create `app/admin/print/page.tsx`, `components/Qr.tsx`; modify `components/admin/RecordList.tsx` (add buttons); Test `tests/qr.test.ts`

**Interfaces:**
- Consumes: `qrcode` `toDataURL`, `linksCsv`, `ChartLayout`.
- Produces: `qrDataUrl(url: string): Promise<string>`; `/admin/print?mode=charts` renders each chart one per page (`page-break-after: always`) with display name, initials label, QR code and short link at the bottom; `?mode=sheet` renders a class sheet (initials, display name, QR code, short link, several per page). "Download links CSV" button saves `Name,Contact,Link` to the device and is never uploaded.

- [ ] **Step 1:** Write test: `qrDataUrl('https://example.com/c/abc')` returns a string starting `data:image/png;base64,`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Both print modes sit behind the admin cookie.
- [ ] **Step 4:** Run tests and build. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: print view, class sheet, links CSV`.

### Task 11: Live dry run

**Files:** Create `tests/fixtures/make-sample.mjs` (generates a fake 3-row .xlsx, outside the repo's real data)

- [ ] **Step 1:** Generate a 3-row fake spreadsheet (one unknown time, one ambiguous date, one unpaid row) into the scratchpad folder, not into the repo.
- [ ] **Step 2:** Deploy to Vercel. Katelyn logs in at `/admin`, uploads the fake file, fixes the flagged row, saves, opens a student link on her phone by scanning the printed QR, edits a record on the phone, reloads the link and sees the change at the same URL.
- [ ] **Step 3:** Check as a stranger (private window): `/api/admin/records` gives 401; the public JSON for a slug contains no birth date, time, place or contact.
- [ ] **Step 4:** Ask Katelyn whether to delete `.github/workflows/pages.yml`; delete only on a yes. Run `npm test` and `npm run build`. Commit: `chore: retire GitHub Pages workflow`.

---

## Self-review

- Spec coverage: upload and paid filter (Task 3, 8), geocode and review (8), unique links and initials (2, 6), print, class sheet and CSV (10), edit from phone and computer (9), public and private split (4, 5, 6, 7), Vercel setup (1), dry run (11). Signup-line wording is placed in the admin upload screen copy in Task 8 (draft text in the spec).
- Types: `PrivateRecord`, `PublicChart`, `Store`, `ParsedRow` and `BatchItem` are defined once and reused with the same names.
- Review Focus lines map to tests in Tasks 2, 3, 6 and 8.
