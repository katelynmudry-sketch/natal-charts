'use client';

import { useRef, useState, type PointerEvent, type ReactNode } from 'react';

const MIN = 1;
const MAX = 3;
const STEP = 0.25;

/** Zoom buttons around the chart. Zoomed in, drag the chart to move around it. Screen only; paper always prints at normal size. */
export default function ChartZoom({ children }: { children: ReactNode }) {
  const [zoom, setZoom] = useState(1);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  const change = (next: number) => setZoom(Math.min(MAX, Math.max(MIN, Math.round(next * 100) / 100)));

  function down(e: PointerEvent<HTMLDivElement>) {
    if (zoom === 1 || !frame.current || (e.target as HTMLElement).closest('button, a')) return;
    drag.current = { x: e.clientX, y: e.clientY, left: frame.current.scrollLeft, top: frame.current.scrollTop };
    frame.current.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || !frame.current) return;
    frame.current.scrollLeft = d.left - (e.clientX - d.x);
    frame.current.scrollTop = d.top - (e.clientY - d.y);
  }
  function up() {
    drag.current = null;
  }

  return (
    <div className="chart-zoom">
      <div
        ref={frame}
        className={zoom > 1 ? 'zoom-frame zoomed' : 'zoom-frame'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <div className="zoom-inner" style={{ width: `${zoom * 100}%` }}>{children}</div>
      </div>
      <div className="zoom-controls no-print" role="group" aria-label="Zoom the chart" title={zoom > 1 ? 'Drag the chart to move around' : undefined}>
        <button type="button" className="btn" onClick={() => change(zoom - STEP)} disabled={zoom <= MIN} aria-label="Zoom out">−</button>
        <span className="zoom-level" aria-live="polite">{Math.round(zoom * 100)}%</span>
        <button type="button" className="btn" onClick={() => change(zoom + STEP)} disabled={zoom >= MAX} aria-label="Zoom in">+</button>
        {zoom > 1 && <button type="button" className="btn" onClick={() => change(1)}>Fit</button>}
      </div>
    </div>
  );
}
