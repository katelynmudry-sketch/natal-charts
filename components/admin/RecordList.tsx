'use client';

import { displayName } from '../../lib/names';
import type { PrivateRecord } from '../../lib/records';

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
      {sorted.map((r) => (
        <div className="row list-row" key={r.slug}>
          <div style={{ flex: 1, minWidth: 160 }}>
            <strong>{r.initials}</strong> · {displayName(r.fullName)}
            <div className="muted">{r.fullName} · {r.contact || 'no contact'}</div>
          </div>
          <a className="btn" href={`/c/${r.slug}`} target="_blank" rel="noreferrer">Open chart</a>
          <button type="button" className="btn primary" onClick={() => onEdit(r)}>Edit</button>
        </div>
      ))}
    </section>
  );
}
