# Bulk chart generation, QR print sheet and admin editing: design

Date: 2026-11-21. Status: awaiting Katelyn's approval.

## Intent and why

Katelyn teaches astrology classes (first one: about 20 people). She wants to drop in a class spreadsheet, generate every student's natal chart in one go, print a class sheet with each student's unique QR code, and email each student their private link. She must be able to fix any chart afterward from her phone or her computer.

The app today is a one-person form deployed as a static site on GitHub Pages. The calculation engine (positions, rising, whole sign houses, sect, chart ruler, morning/evening star, moon phase, time zones, geocoding) already exists and is reused as is.

## Goals

- Upload an .xlsx (columns: Name, Contact, DOB, Time, Location, Paid Y/N). Process only paid rows (Y/y/yes). Row-level errors never stop the batch.
- Geocode each location in the browser, show a review table, let Katelyn fix place matches, time and the herbal ally text before saving.
- Save every chart with a random unguessable link (`/c/{slug}`, at least 10 URL-safe characters) and a file name based on the person's initials.
- Print view: one chart per page with a QR code and short link. Class sheet: names with their QR codes for handing out.
- Download a links CSV (Name, Contact, Link) for email mail merge.
- Edit any saved chart from `/admin` on any device. Saving recalculates the chart at the same slug, so the printed QR code stays valid.

## Non-goals

- No AI reads, receives or processes birth data or contact info. Build and test with made-up rows only.
- No student accounts, no notes syncing (notes stay on the student's device).
- No automated email sending. Katelyn mail-merges from the links CSV herself.
- No Solarium self-serve public version (later project).

## Anti-goals

- Birth data or contact info appearing on any public page, public file or URL.
- A QR code that breaks after an edit.
- Real student data ever appearing in a transcript, test or commit.

## Privacy model (decided with Katelyn)

Two layers, stored separately:
1. **Public chart** at `charts/{slug}.json`: display name as **first name plus last initial** ("Maria S."), event id, createdAt, timeKnown, calculated placements, herbal ally. No birth date, time, place or contact.
2. **Private admin record** at a separate private path: full name, contact, DOB, time, location text, matched place, lat/long, zone, paid, slug, initials. Readable only through password-checked API routes. Nothing public links to it.

The private store means the earlier handoff rule "raw birth data is never stored online" is replaced by "never stored publicly and never seen by AI." Katelyn approved this so she can edit from phone and computer. The student signup line changes to match (draft: "We show your first name and last initial and your chart placements at a private link. Your birth details are stored privately so your chart can be corrected.").

Admin security: `ADMIN_PASSWORD` env var chosen by Katelyn and typed into Vercel herself. Login sets a signed httpOnly cookie. All write and private-read routes check it server-side. The public save route rejects any payload containing birth date, time, place, contact or full-name fields.

## Approaches considered

- **Link storage.** (a) Vercel plus Blob storage, short links, clean QR codes. (b) Stay on GitHub Pages and encode the chart in the URL: no setup, but long links and dense QR codes, and names and placements sit in the URL. **Chosen: (a).**
- **Where raw rows live.** (a) Browser only: breaks the phone-and-computer need. (b) Private server store behind the admin login. (c) Browser-side encryption with a passphrase: strongest, but forgotten passphrase means lost data and more to build. **Chosen: (b).** Katelyn said yes to private online storage and left the option to me.

## Decisions

- Platform: Next.js on Vercel, Vercel Blob (public for charts, private for admin records). Katelyn already uses Vercel.
- File names: initials of the full name, for example `MS`. Collisions get `MS-2`, `MS-3` (my call). The same name is used for downloaded chart files and for the print and class-sheet labels. The URL slug stays random and is not the initials.
- Email: links CSV only (Name, Contact, Link), downloaded to her device.
- Edits: open a record in `/admin`, change DOB, time, place, name or herbal ally, save. Chart recalculates and overwrites the public file at the same slug. Re-running a batch with the same person updates instead of duplicating (match on slug, not name).
- Time unknown: follow handoff section 5.6 (noon calculation, signs only, friendly note).
- Ambiguous dates like 03/04/1990 are flagged on the review screen for confirmation.

## Constraints

- Static export (`output: 'export'`) must be removed because API routes need a server. The GitHub Pages workflow gets retired once Vercel is live (my call, I will confirm before deleting it).
- `AGENTS.md` warns this Next.js version has breaking changes. The builder must read the relevant guide in `node_modules/next/dist/docs/` before writing routes.
- Vercel setup: I create the project, Blob stores and deploy after Katelyn confirms each step. Katelyn types the admin password into Vercel herself.
- Spreadsheet parsing uses SheetJS in the browser. Geocoding uses the existing Open-Meteo lookup.

## Left to the builder

- Exact review-table layout, print and class-sheet styling, QR size.
- Dependency choices for QR codes and slugs (`qrcode`, `nanoid` per the handoff).
- Test data: three made-up rows only.

## Build phases

1. Vercel project, Blob stores, env vars, remove static export.
2. Admin login and password-checked API routes (public chart save, private record read/write).
3. Spreadsheet upload, review table with fixes, batch save.
4. `/c/{slug}` public chart page from saved JSON.
5. Edit-from-any-device flow.
6. Print view, class sheet with QR codes, links CSV.
7. Dry run with a fake 3-row spreadsheet.
