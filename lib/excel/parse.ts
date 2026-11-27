import * as XLSX from 'xlsx';

export interface ParsedRow {
  /** Spreadsheet row number (the header is row 1). */
  rowNumber: number;
  fullName: string;
  contact: string;
  /** YYYY-MM-DD */
  date: string;
  /** True when the text could be day/month or month/day. The date holds the month/day reading. */
  dateAmbiguous: boolean;
  /** HH:mm (24 hour), or null when unknown. */
  time: string | null;
  location: string;
}

export interface RowError {
  rowNumber: number;
  message: string;
}

/** Reads the first sheet of an .xlsx file. Dates and times stay as raw numbers. */
export function readWorkbook(file: ArrayBuffer): Record<string, unknown>[] {
  const wb = XLSX.read(file, { type: 'array', cellDates: false });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: true });
}

/** The columns the spreadsheet upload uses, in order. */
export const HEADERS = ['Name', 'Contact', 'DOB', 'Time', 'Location', 'Paid Y/N'] as const;

/**
 * Turns pasted text into the same shape readWorkbook returns. Excel and Google Sheets copy tab separated
 * text; rows copied out of a CSV file are comma separated.
 * A header row is optional: without one, the columns are read in the standard order.
 */
export function readPasted(text: string): Record<string, unknown>[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) return [];
  const split = (l: string) =>
    l.includes('\t') ? l.split('\t').map((c) => c.trim().replace(/^"(.*)"$/, '$1')) : splitCsvLine(l);
  const first = split(lines[0]);
  const known = new Set(HEADERS.map((h) => h.toLowerCase()));
  const hasHeader = first.some((c) => known.has(c.toLowerCase()));
  const cols = hasHeader ? first : [...HEADERS];
  const recs = (hasHeader ? lines.slice(1) : lines).map((l) => {
    const cells = l.includes('\t') ? split(l) : fitColumns(split(l), cols);
    const rec: Record<string, unknown> = {};
    cols.forEach((c, i) => { rec[c] = cells[i] ?? ''; });
    return rec;
  });
  // Pasting is a deliberate choice of rows. If nothing in the paste says paid or unpaid, count every row as paid.
  const paidKey = (r: Record<string, unknown>) => Object.keys(r).find((k) => k.trim().toLowerCase() === 'paid y/n');
  const anyPaidValue = recs.some((r) => {
    const k = paidKey(r);
    return k !== undefined && String(r[k]).trim() !== '';
  });
  if (!anyPaidValue) {
    for (const r of recs) r[paidKey(r) ?? 'Paid Y/N'] = 'Y';
  }
  return recs;
}

/** Splits one CSV line. Commas inside quotes stay in the cell, and "" inside quotes is a quote mark. */
function splitCsvLine(line: string): string[] {
  const cells = [...line.matchAll(/(?:^|,)(\s*"(?:[^"]|"")*"\s*(?=,|$)|[^,]*)/g)];
  return cells.map((m) => {
    const c = m[1].trim();
    return /^".*"$/.test(c) ? c.slice(1, -1).replace(/""/g, '"').trim() : c;
  });
}

/** Rejoins a location typed without quotes (Portland, OR), which splits into extra cells. */
function fitColumns(cells: string[], cols: string[]): string[] {
  const names = cols.map((c) => c.toLowerCase());
  const at = names.indexOf('location');
  if (at < 0) return cells;
  // A last cell that isn't a yes or no means this row has no paid value.
  const noPaid = names[names.length - 1] === 'paid y/n' && !/^(y|yes|n|no|)$/i.test(cells[cells.length - 1]);
  const extra = cells.length - (noPaid ? cols.length - 1 : cols.length);
  if (extra < 0) return cells;
  const joined = [...cells.slice(0, at), cells.slice(at, at + extra + 1).join(', '), ...cells.slice(at + extra + 1)];
  return noPaid ? [...joined, ''] : joined;
}

const pad = (n: number) => String(n).padStart(2, '0');

function validYmd(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

function parseDate(v: unknown): { date: string; ambiguous: boolean } | null {
  if (typeof v === 'number') {
    // Excel serial days since 1899-12-30 (25569 days before the Unix epoch).
    const ms = Math.round((v - 25569) * 86400000);
    const dt = new Date(ms);
    const out = validYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    return out ? { date: out, ambiguous: false } : null;
  }
  const s = String(v ?? '').trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) {
    const out = validYmd(+m[1], +m[2], +m[3]);
    return out ? { date: out, ambiguous: false } : null;
  }
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (m) {
    const a = +m[1];
    const b = +m[2];
    const y = +m[3];
    const asMonthFirst = a <= 12 ? validYmd(y, a, b) : null;
    const asDayFirst = b <= 12 ? validYmd(y, b, a) : null;
    if (asMonthFirst && asDayFirst) return { date: asMonthFirst, ambiguous: a !== b };
    const out = asMonthFirst ?? asDayFirst;
    return out ? { date: out, ambiguous: false } : null;
  }
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const monthNum = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;
  // "Sept 4/1996", "September 4, 1996", "Sep. 4th 1996"
  m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s*[,/\s]\s*(\d{4})$/.exec(s);
  if (m && monthNum(m[1])) {
    const out = validYmd(+m[3], monthNum(m[1]), +m[2]);
    return out ? { date: out, ambiguous: false } : null;
  }
  // "4 Sep 1996", "4th September, 1996"
  m = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(s);
  if (m && monthNum(m[2])) {
    const out = validYmd(+m[3], monthNum(m[2]), +m[1]);
    return out ? { date: out, ambiguous: false } : null;
  }
  return null;
}

/** Returns HH:mm, null for unknown/blank, or undefined when the value can't be read. */
function parseTime(v: unknown): string | null | undefined {
  if (v === undefined || v === null) return null;
  if (typeof v === 'number') {
    if (v < 0 || v >= 1) return undefined;
    const total = Math.round(v * 24 * 60);
    return `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
  }
  const s = String(v).trim().toLowerCase();
  // Any note that says unknown counts as unknown, e.g. "Time Unknown (evening)".
  if (s === '' || s.includes('unknown') || s === 'n/a' || s === '?') return null;
  const m = /^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)?$/.exec(s);
  if (!m) return undefined;
  let h = +m[1];
  const min = m[2] ? +m[2] : 0;
  if (min > 59) return undefined;
  if (m[3]) {
    if (h < 1 || h > 12) return undefined;
    h = (h % 12) + (m[3] === 'pm' ? 12 : 0);
  } else if (h > 23) {
    return undefined;
  }
  return `${pad(h)}:${pad(min)}`;
}

const isPaid = (v: unknown) => ['y', 'yes'].includes(String(v ?? '').trim().toLowerCase());

export function parseRows(raw: Record<string, unknown>[]): { rows: ParsedRow[]; errors: RowError[]; skipped: RowError[] } {
  const rows: ParsedRow[] = [];
  const errors: RowError[] = [];
  /** Paid rows with no birth details yet. Reported as a note, not an error. */
  const skipped: RowError[] = [];

  raw.forEach((rec, i) => {
    const rowNumber = i + 2;
    const cells: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rec)) cells[k.trim().toLowerCase()] = v;
    const text = (k: string) => String(cells[k] ?? '').trim();

    const allBlank = ['name', 'contact', 'dob', 'time', 'location', 'paid y/n'].every((k) => text(k) === '');
    if (allBlank || !isPaid(cells['paid y/n'])) return;

    const fail = (message: string) => errors.push({ rowNumber, message });
    const fullName = text('name');
    const location = text('location');
    // Paid but nothing filled in: leave the row out instead of calling it an error.
    if (text('dob') === '' && location === '') {
      if (fullName) skipped.push({ rowNumber, message: `${fullName}: no birth details yet, skipped.` });
      return;
    }
    if (!fullName) return fail('Name is missing.');

    const date = parseDate(cells['dob']);
    if (!date) return fail(`Could not read the date "${text('dob')}". Use YYYY-MM-DD.`);

    const time = parseTime(cells['time']);
    if (time === undefined) return fail(`Could not read the time "${text('time')}". Use 2:15 PM, 14:15 or unknown.`);

    rows.push({
      rowNumber,
      fullName,
      contact: text('contact'),
      date: date.date,
      dateAmbiguous: date.ambiguous,
      time,
      location,
    });
  });

  return { rows, errors, skipped };
}
