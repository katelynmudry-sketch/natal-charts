'use client';

import { useState } from 'react';
import { computeChart } from '../../lib/batch';
import { applyEdit } from '../../lib/editRecord';
import { EVENTS } from '../../lib/event';
import type { Place } from '../../lib/geo/geocode';
import type { PrivateRecord } from '../../lib/records';
import { api } from './api';
import PlaceEditor from './PlaceEditor';

interface Props {
  record: PrivateRecord;
  onSaved: (rec: PrivateRecord) => void;
  onClose: () => void;
}

/** Edit one saved chart. Saving recalculates it and keeps the same link and QR code. */
export default function RecordEditor({ record, onSaved, onClose }: Props) {
  const [name, setName] = useState(record.fullName);
  const [contact, setContact] = useState(record.contact);
  const [date, setDate] = useState(record.date);
  const [time, setTime] = useState<string | null>(record.time);
  const [event, setEvent] = useState(record.event);
  const [ally, setAlly] = useState(record.herbalAlly);
  const [places, setPlaces] = useState<Place[]>([
    { label: record.placeLabel, latitude: record.latitude, longitude: record.longitude, timezone: record.zone },
  ]);
  const [placeIndex, setPlaceIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    setBusy(true);
    setError('');
    try {
      const place = places[placeIndex];
      const edited = applyEdit(record, {
        fullName: name.trim(),
        contact,
        date,
        time,
        location: place.label === record.placeLabel ? record.location : place.label,
        placeLabel: place.label,
        latitude: place.latitude,
        longitude: place.longitude,
        zone: place.timezone,
        event,
        herbalAlly: ally,
      });
      const chart = computeChart({ date: edited.date, time: edited.time }, place);
      const { slug: _s, initials: _i, createdAt: _c, updatedAt: _u, ...fields } = edited;
      const r = await api<PrivateRecord | { error: string }>(`/api/admin/records/${record.slug}`, {
        method: 'PUT',
        body: { record: fields, chart },
      });
      if (r.status === 200) onSaved(r.data as PrivateRecord);
      else setError(r.status === 401 ? 'Your session ended. Reload and sign in again.' : (r.data as { error: string }).error);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card form" style={{ maxWidth: 900 }}>
      <h2>Edit {record.initials}</h2>
      <p className="muted">Saving recalculates the chart. The student's link and QR code stay the same: /c/{record.slug}</p>
      <div className="row">
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Contact
          <input value={contact} onChange={(e) => setContact(e.target.value)} />
        </label>
      </div>
      <div className="row">
        <label>
          Date of birth
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Time
          <input type="time" value={time ?? ''} disabled={time === null} onChange={(e) => setTime(e.target.value || null)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={time === null} onChange={(e) => setTime(e.target.checked ? null : '12:00')} />
          Time unknown
        </label>
      </div>
      <PlaceEditor
        initialText={record.location}
        places={places}
        placeIndex={placeIndex}
        onPick={(p, i) => { setPlaces(p); setPlaceIndex(i); }}
      />
      <div className="row">
        <label>
          Event
          <select value={event} onChange={(e) => setEvent(e.target.value)}>
            {Object.values(EVENTS).map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
          </select>
        </label>
        <label>
          Herbal ally
          <input value={ally.text} onChange={(e) => setAlly({ ...ally, text: e.target.value })} />
        </label>
        <label>
          Herbal ally link
          <input value={ally.link} onChange={(e) => setAlly({ ...ally, link: e.target.value })} />
        </label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="btn primary" onClick={save} disabled={busy || !name.trim() || !date}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
        <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
      </div>
    </section>
  );
}
