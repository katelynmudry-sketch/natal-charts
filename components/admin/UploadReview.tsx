'use client';

import { useState } from 'react';
import { buildBatch, computeChart, matchExisting, reviewReasons, type BatchItem } from '../../lib/batch';
import { HEADERS, parseRows, readPasted, readWorkbook, type RowError } from '../../lib/excel/parse';
import { searchPlaces, type Place } from '../../lib/geo/geocode';
import { EVENTS } from '../../lib/event';
import { linksCsv } from '../../lib/links';
import type { HerbalAlly, PrivateRecord } from '../../lib/records';
import { api, downloadText, errorText } from './api';
import PlaceEditor from './PlaceEditor';

interface ReviewItem extends BatchItem {
  confirmed: boolean;
  ally: HerbalAlly;
}

export const SIGNUP_LINE =
  'We show your first name and last initial and your chart placements at a private link. Your birth details are stored privately so your chart can be corrected.';

const canSave = (it: ReviewItem) => it.chart !== null && it.status !== 'error' && (it.status !== 'needsReview' || it.confirmed);

export default function UploadReview({ onSaved, existing }: { onSaved: () => void; existing: PrivateRecord[] }) {
  const [event, setEvent] = useState(Object.keys(EVENTS)[0]);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [rowErrors, setRowErrors] = useState<RowError[]>([]);
  const [skipped, setSkipped] = useState<RowError[]>([]);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [pasted, setPasted] = useState('');
  const [saved, setSaved] = useState<PrivateRecord[]>([]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    await load('Reading the spreadsheet…', async () => readWorkbook(await file.arrayBuffer()));
  }

  async function onPaste() {
    if (!pasted.trim()) {
      setMessage('Paste some rows first.');
      return;
    }
    await load('Reading the pasted rows…', async () => readPasted(pasted));
  }

  async function load(label: string, read: () => Promise<Record<string, unknown>[]>) {
    setMessage('');
    setSaved([]);
    setBusy(label);
    try {
      const { rows, errors, skipped: notes } = parseRows(await read());
      setRowErrors(errors);
      setSkipped(notes);
      if (rows.length === 0) {
        setItems([]);
        setMessage(errors.length || notes.length ? 'No charts could be made from these rows. See the notes below.' : 'No paid rows found. Check the Paid Y/N column.');
        return;
      }
      setBusy(`Looking up places for ${rows.length} people (about ${Math.ceil(rows.length / 4)} seconds)…`);
      const { items: built } = await buildBatch(rows, searchPlaces);
      setItems(matchExisting(built, existing).map((b) => ({ ...b, confirmed: false, ally: b.existing?.herbalAlly ?? { text: '', link: '' } })));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not read that file.');
    } finally {
      setBusy('');
    }
  }

  /** Applies an edit and recalculates the chart. */
  function update(i: number, patch: Partial<ReviewItem>, row?: Partial<ReviewItem['row']>) {
    setItems((all) =>
      all.map((it, j) => {
        if (j !== i) return it;
        const next: ReviewItem = { ...it, ...patch, row: { ...it.row, ...row } };
        if (next.places.length === 0) return next;
        try {
          next.chart = computeChart(next.row, next.places[next.placeIndex]);
          const reasons = reviewReasons(next.row, next.places);
          if (next.status === 'error') {
            next.status = reasons.length ? 'needsReview' : 'ready';
            next.message = reasons.join(' ');
          }
        } catch (e) {
          next.chart = null;
          next.status = 'error';
          next.message = e instanceof Error ? e.message : 'Could not calculate this chart.';
        }
        return next;
      }),
    );
  }

  function pickPlace(i: number, places: Place[], index: number) {
    update(i, { places, placeIndex: index, confirmed: false });
  }

  async function saveAll() {
    setBusy('Saving charts…');
    setMessage('');
    const records = items.map((it) => {
      const p = it.places[it.placeIndex];
      return {
        record: {
          fullName: it.row.fullName,
          contact: it.row.contact,
          date: it.row.date,
          time: it.row.time,
          location: it.row.location,
          placeLabel: p.label,
          latitude: p.latitude,
          longitude: p.longitude,
          zone: p.timezone,
          paid: true as const,
          event,
          herbalAlly: it.ally,
        },
        chart: it.chart,
      };
    });
    try {
      const r = await api<PrivateRecord[] | { error: string }>('/api/admin/records', { method: 'PUT', body: { records } });
      if (r.status === 200) {
        setSaved(r.data as PrivateRecord[]);
        setItems([]);
        onSaved();
      } else {
        setMessage(errorText(r.status, r.data));
      }
    } catch {
      setMessage('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy('');
    }
  }

  const blocked = items.filter((it) => !canSave(it)).length;

  return (
    <section className="card form" style={{ maxWidth: 900 }}>
      <h2>Upload a class spreadsheet</h2>
      <p className="muted">
        Columns: Name, Contact, DOB, Time, Location, Paid Y/N. Only paid rows are used. The file is read in this browser and never goes to
        an AI tool.
      </p>
      <div className="row">
        <label>
          Event
          <select value={event} onChange={(e) => setEvent(e.target.value)}>
            {Object.values(EVENTS).map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.title}</option>
            ))}
          </select>
        </label>
        <label>
          Spreadsheet (.xlsx)
          <input type="file" accept=".xlsx" onChange={(e) => onFile(e.target.files?.[0])} disabled={!!busy} />
        </label>
      </div>
      <label>
        Or paste rows from Excel, Google Sheets or a CSV file
        <textarea
          rows={6}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder={HEADERS.join('\t') + '\nJane Doe\tjane@example.com\t1990-04-12\t2:15 PM\tPortland, OR\tY'}
          disabled={!!busy}
        />
      </label>
      <div className="actions">
        <button type="button" className="btn" onClick={() => setPasted(HEADERS.join('\t') + '\n')} disabled={!!busy}>
          Insert headers
        </button>
        <button type="button" className="btn primary" onClick={onPaste} disabled={!!busy || !pasted.trim()}>
          Read pasted rows
        </button>
      </div>
      <details>
        <summary>Signup form line for students</summary>
        <textarea readOnly rows={3} value={SIGNUP_LINE} onFocus={(e) => e.currentTarget.select()} />
      </details>
      {busy && <p className="muted" role="status">{busy}</p>}
      {message && <p className="error" role="alert">{message}</p>}
      {skipped.length > 0 && (
        <details>
          <summary className="muted">{skipped.length} paid row{skipped.length === 1 ? '' : 's'} left out (no birth details)</summary>
          <ul className="muted">
            {skipped.map((e) => <li key={e.rowNumber}>Row {e.rowNumber}: {e.message}</li>)}
          </ul>
        </details>
      )}
      {rowErrors.length > 0 && (
        <div className="error" role="alert">
          <strong>Skipped rows:</strong>
          <ul>
            {rowErrors.map((e) => <li key={e.rowNumber}>Row {e.rowNumber}: {e.message}</li>)}
          </ul>
        </div>
      )}

      {items.map((it, i) => (
        <div className="card review-item" key={it.row.rowNumber}>
          <div className="row">
            <label>
              Name
              <input value={it.row.fullName} onChange={(e) => update(i, {}, { fullName: e.target.value })} />
            </label>
            <label>
              Contact
              <input value={it.row.contact} onChange={(e) => update(i, {}, { contact: e.target.value })} />
            </label>
          </div>
          <div className="row">
            <label>
              Date of birth
              <input type="date" value={it.row.date} onChange={(e) => update(i, { confirmed: false }, { date: e.target.value, dateAmbiguous: false })} />
            </label>
            <label>
              Time
              <input type="time" value={it.row.time ?? ''} disabled={it.row.time === null} onChange={(e) => update(i, {}, { time: e.target.value || null })} />
            </label>
            <label className="check">
              <input type="checkbox" checked={it.row.time === null} onChange={(e) => update(i, {}, { time: e.target.checked ? null : '12:00' })} />
              Time unknown
            </label>
          </div>
          <PlaceEditor initialText={it.row.location} places={it.places} placeIndex={it.placeIndex} onPick={(p, idx) => pickPlace(i, p, idx)} />
          <div className="row">
            <label>
              Herbal ally (optional)
              <input value={it.ally.text} onChange={(e) => update(i, { ally: { ...it.ally, text: e.target.value } })} />
            </label>
            <label>
              Herbal ally link (optional)
              <input value={it.ally.link} onChange={(e) => update(i, { ally: { ...it.ally, link: e.target.value } })} />
            </label>
          </div>
          {it.chart && (
            <p className="muted">
              Sun {it.chart.planets.sun.sign} · Moon {it.chart.planets.moon.sign} · Rising {it.chart.rising ? it.chart.rising.sign : 'needs birth time'}
            </p>
          )}
          {it.existing && <p className="muted">Updates the saved chart {it.existing.initials}. Same link and QR code.</p>}
          {it.status === 'error' && <p className="error" role="alert">Row {it.row.rowNumber}: {it.message}</p>}
          {it.status === 'needsReview' && (
            <label className="check">
              <input type="checkbox" checked={it.confirmed} onChange={(e) => update(i, { confirmed: e.target.checked })} />
              {it.message} Tick when it looks right.
            </label>
          )}
          <button type="button" className="btn" onClick={() => setItems((all) => all.filter((_, j) => j !== i))}>Remove this row</button>
        </div>
      ))}

      {items.length > 0 && (
        <div className="actions">
          <button type="button" className="btn primary" onClick={saveAll} disabled={!!busy || blocked > 0}>
            Save {items.length} chart{items.length === 1 ? '' : 's'}
          </button>
          {blocked > 0 && <span className="muted">{blocked} row{blocked === 1 ? '' : 's'} still need attention.</span>}
        </div>
      )}

      {saved.length > 0 && (
        <div className="card">
          <p>Saved {saved.length} chart{saved.length === 1 ? '' : 's'}.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => downloadText('chart-links.csv', linksCsv(saved, window.location.origin))}>
              Download links file
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
