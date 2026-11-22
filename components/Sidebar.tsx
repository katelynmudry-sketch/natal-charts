import type { Chart } from '../lib/astro/chart';
import { ALL_PLANETS } from '../lib/astro/positions';
import { HOUSE_CONTENT, isTodo, nodeInfo, planetInfo } from '../lib/content';
import SignLabel from './SignLabel';

const fmt = (deg: number) => {
  let d = Math.floor(deg);
  let m = Math.round((deg - d) * 60);
  if (m === 60) { d += 1; m = 0; }
  return `${d}°${String(m).padStart(2, '0')}'`;
};

export default function Sidebar({ chart, full = false, hideInPrint = false, collapsible = false }: { chart: Chart; full?: boolean; hideInPrint?: boolean; collapsible?: boolean }) {
  const rows = (
    <>
      {chart.rising && (
        <div className="planet-row" style={{ borderLeftColor: '#d4a843' }}>
          <div className="glyph" style={{ background: '#d4a843' }}>↑</div>
          <div>
            <div className="planet-name" style={{ color: '#d4a843' }}>
              Rising
              <span className="placement"><SignLabel sign={chart.rising.sign} /> <span className="deg">{fmt(chart.rising.degree)}</span></span>
            </div>
            {/* The Rising sign is the start of the 1st house, so it uses the 1st house description. */}
            <div className="blurb">{HOUSE_CONTENT[0].text}</div>
            {chart.midheaven && <div className="muted">Midheaven: <SignLabel sign={chart.midheaven.sign} /> {fmt(chart.midheaven.degree)}</div>}
          </div>
        </div>
      )}

      {ALL_PLANETS.map((id) => {
        const info = planetInfo(id);
        const p = chart.planets[id];
        const moonSplit = id === 'moon' && !chart.timeKnown && chart.moonSigns.length > 1;
        return (
          <div key={id} data-planet={id} className="planet-row" style={{ borderLeftColor: info.color }}>
            <div className="glyph" style={{ background: info.color, color: id === 'pluto' ? '#fff' : '#0a0e27' }}>{info.symbol}</div>
            <div>
              <div className="planet-name" style={{ color: info.color }}>
                {info.title}
                <span className="placement">
                  {moonSplit
                    ? chart.moonSigns.map((sg, n) => <span key={sg}>{n > 0 && ' or '}<SignLabel sign={sg} /></span>)
                    : <><SignLabel sign={p.sign} /> <span className="deg">{fmt(p.degree)}</span></>}
                </span>
                {p.retrograde && <span className="tag" title="Retrograde" aria-label="Retrograde">Rx</span>}
              </div>
              <div className="blurb">{info.text}</div>
            </div>
          </div>
        );
      })}

      {chart.nodes && (
        <>
          <h3 className="sidebar-subhead">Lunar nodes</h3>
          {(['north', 'south'] as const).map((which) => {
            const info = nodeInfo(`${which}-node`);
            const n = chart.nodes![which];
            return (
              <div key={which} className="planet-row node-row" style={{ borderLeftColor: info.color }}>
                <div className="glyph zsym" style={{ background: info.color }}>{info.symbol}</div>
                <div>
                  <div className="planet-name" style={{ color: info.color }}>
                    {info.title}
                    <span className="placement"><SignLabel sign={n.sign} /> <span className="deg">{fmt(n.degree)}</span></span>
                  </div>
                  {!isTodo(info.text) && <div className="blurb">{info.text}</div>}
                </div>
              </div>
            );
          })}
        </>
      )}
    </>
  );

  /* The live page folds the list under a tap-to-open heading (open to start with); paper always shows it open. */
  if (collapsible) {
    return (
      <details className={'sidebar sidebar-collapsible' + (hideInPrint ? ' no-print' : '')} open>
        <summary><h2>Your placements</h2></summary>
        {rows}
      </details>
    );
  }
  return (
    <aside className={(full ? 'sidebar full' : 'sidebar') + (hideInPrint ? ' no-print' : '')}>
      <h2>Your placements</h2>
      {rows}
    </aside>
  );
}
