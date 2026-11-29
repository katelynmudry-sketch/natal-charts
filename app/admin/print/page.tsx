'use client';

import Link from 'next/link';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '../../../components/admin/api';
import ChartLayout from '../../../components/ChartLayout';
import FeatureCards from '../../../components/FeatureCards';
import Qr from '../../../components/Qr';
import BirthDetails from '../../../components/BirthDetails';
import SiteLinks from '../../../components/SiteLinks';
import Sidebar from '../../../components/Sidebar';
import ZodiacSheet from '../../../components/ZodiacSheet';
import { computeChart } from '../../../lib/batch';
import { EVENTS, SITE_LINKS } from '../../../lib/event';
import { displayName } from '../../../lib/names';
import { printTitle } from '../../../lib/printTitle';
import type { PrivateRecord } from '../../../lib/records';

function PrintView() {
  const params = useSearchParams();
  const asked = params.get('mode');
  const mode = asked === 'sheet' || asked === 'wheels' ? asked : 'charts';
  const only = params.get('only');
  const [records, setRecords] = useState<PrivateRecord[] | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
    document.documentElement.dataset.theme = 'light';
    void api<PrivateRecord[]>('/api/admin/records').then((r) => {
      if (r.status === 200) {
        const all = [...r.data].sort((a, b) => a.initials.localeCompare(b.initials, undefined, { numeric: true }));
        const picked = only ? all.filter((x) => x.slug === only) : all;
        setRecords(picked);
        document.title = printTitle(only && picked.length === 1 ? picked[0].initials : null);
      } else {
        setSignedOut(true);
      }
    });
  }, [only]);

  // Charts are recalculated here, in the browser, from the private records.
  const charts = useMemo(
    () => (mode !== 'sheet' && records ? records.map((r) => computeChart({ date: r.date, time: r.time }, { latitude: r.latitude, longitude: r.longitude, timezone: r.zone })) : []),
    [mode, records],
  );

  if (signedOut) {
    return <p className="center">Please <Link href="/admin">sign in on the admin page</Link> first.</p>;
  }
  if (!records) return <p className="muted center">Loading…</p>;

  return (
    <main className="page print-page">
      <div className="actions no-print">
        <Link className="btn" href="/admin">Back to admin</Link>
        <button type="button" className="btn primary" onClick={() => window.print()}>Print</button>
        <span className="muted">{mode === 'sheet' ? 'Class sheet' : mode === 'wheels' ? 'Charts only, one page each' : 'Full charts'} · {records.length} people</span>
      </div>

      {/* Only this view turns the paper sideways; the other printouts stay upright. */}
      {/* No paper margin here: the breathing room is padding in globals.css, so it survives "Margins: None" in the print dialog. */}
      {mode === 'wheels' && <style>{'@media print { @page { size: letter landscape; margin: 0; } }'}</style>}

      {mode === 'wheels' &&
        records.map((r, i) => (
          <section className="print-wheel" key={r.slug}>
            <header className="header">
              <div className="wheel-who">
                <h1>{displayName(r.fullName)}</h1>
                <BirthDetails birth={r} />
              </div>
              <div className="wheel-logos">
                {SITE_LINKS.map((l) => (
                  <img key={l.url} src={l.logo} alt={`${l.name} logo`} />
                ))}
              </div>
            </header>
            <ChartLayout chart={charts[i]} wheelOnly />
          </section>
        ))}

      {mode === 'charts' &&
        records.map((r, i) => {
          const event = EVENTS[r.event] ?? EVENTS.solarium;
          const link = `${origin}/c/${r.slug}`;
          return (
            <section className="print-chart" key={r.slug}>
              <header className="header">
                <p className="brand">{event.brands.map((b) => b.name).join(' × ').toUpperCase()}</p>
                <h1>{displayName(r.fullName)}</h1>
                <BirthDetails birth={r} />
              </header>
              <div className="layout">
                <div className="main-col">
                  <ChartLayout chart={charts[i]} />
                  <FeatureCards chart={charts[i]} ally={r.herbalAlly} />
                </div>
              </div>
              <footer className="print-footer">
                <Qr url={link} size={110} />
                <div>
                  <strong>{r.initials}</strong>
                  <div>{link}</div>
                  <div className="muted">Scan to open your private chart page.</div>
                  <SiteLinks />
                </div>
              </footer>
              <div className="print-page-two">
                <header className="header">
                  <p className="brand">{event.brands.map((b) => b.name).join(' × ').toUpperCase()}</p>
                  <h1>{displayName(r.fullName)}</h1>
                </header>
                <div className="layout">
                  <Sidebar chart={charts[i]} full />
                  <ZodiacSheet />
                </div>
                <SiteLinks />
              </div>
            </section>
          );
        })}

      {mode === 'sheet' && (
        <section className="sheet-grid">
          {records.map((r) => {
            const link = `${origin}/c/${r.slug}`;
            return (
              <div className="sheet-cell" key={r.slug}>
                <Qr url={link} size={130} />
                <div>
                  <strong>{r.initials}</strong> · {displayName(r.fullName)}
                  <div className="sheet-link">{link}</div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </main>
  );
}

export default function PrintPage() {
  return (
    <Suspense fallback={<p className="muted center">Loading…</p>}>
      <PrintView />
    </Suspense>
  );
}
