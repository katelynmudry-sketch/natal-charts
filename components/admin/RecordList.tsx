'use client';

import { linksCsv } from '../../lib/links';
import { displayName } from '../../lib/names';
import type { PrivateRecord } from '../../lib/records';
import { downloadText } from './api';

interface Props {
  records: PrivateRecord[];
  onEdit: (rec: PrivateRecord) => void;
}

/** Saved charts. Each row opens the public link or the editor. Works at phone width. */
export default function RecordList({ records, onEdit }: Props) {
  if (records.length === 0) return <p className="muted center">No saved charts yet.</p>;
  const sorted = [...records].sort((a, b) => a.initials.localeCompare(b.initials, undefined, { numeric: true }));
  return (
    <section className="card form" style={{ maxWidth: 900 }}>
      <h2>Saved charts ({records.length})</h2>
      <div className="actions">
        <a className="btn" href="/admin/print?mode=charts" target="_blank" rel="noreferrer">Print all charts</a>
        <a className="btn" href="/admin/print?mode=wheels" target="_blank" rel="noreferrer">Print charts only</a>
        <a className="btn" href="/admin/print?mode=sheet" target="_blank" rel="noreferrer">Print class sheet</a>
        <button type="button" className="btn" onClick={() => downloadText('chart-links.csv', linksCsv(records, window.location.origin))}>
          Download links file
        </button>
      </div>
      {sorted.map((r) => (
        <div className="row list-row" key={r.slug}>
          <div style={{ flex: 1, minWidth: 160 }}>
            <strong>{r.initials}</strong> · {displayName(r.fullName)}
            <div className="muted">{r.fullName} · {r.contact || 'no contact'}</div>
          </div>
          <a className="btn" href={`/c/${r.slug}`} target="_blank" rel="noreferrer">Open chart</a>
          <a className="btn" href={`/admin/print?mode=charts&only=${r.slug}`} target="_blank" rel="noreferrer">Print / PDF</a>
          <a className="btn" href={`/admin/print?mode=wheels&only=${r.slug}`} target="_blank" rel="noreferrer">Chart only</a>
          <button type="button" className="btn primary" onClick={() => onEdit(r)}>Edit</button>
        </div>
      ))}
    </section>
  );
}
