'use client';

import { useEffect, useState } from 'react';

/** Dark/white mode and print buttons for the student page. Every visit starts in dark mode. */
export default function PageActions() {
  const [light, setLight] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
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
