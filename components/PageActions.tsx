'use client';

import { useEffect, useState } from 'react';

const THEME_KEY = 'natal-theme';

/** Dark/white mode and print buttons for the student page. */
export default function PageActions() {
  const [light, setLight] = useState(false);

  useEffect(() => {
    try { if (window.localStorage.getItem(THEME_KEY) === 'light') setLight(true); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    try { window.localStorage.setItem(THEME_KEY, light ? 'light' : 'dark'); } catch { /* ignore */ }
  }, [light]);

  return (
    <div className="actions no-print">
      <button type="button" className="btn" onClick={() => setLight((l) => !l)} aria-pressed={light}>
        {light ? 'Dark mode' : 'White mode'}
      </button>
      <button type="button" className="btn" onClick={() => window.print()}>Print this page</button>
    </div>
  );
}
