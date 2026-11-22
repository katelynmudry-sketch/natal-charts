import { elementOf } from '../lib/astro/elements';
import { SIGNS, SIGN_SYMBOLS } from '../lib/astro/util';
import { PLANET_CONTENT, SIGN_CONTENT } from '../lib/content';

/** Zodiac cheat sheet: sign, its name, element, traditional ruler, and one line. */
function Rows() {
  return (
    <>
      {SIGNS.map((sign) => {
        const c = SIGN_CONTENT.find((s) => s.id === sign);
        const ruler = PLANET_CONTENT.find((p) => p.rules.includes(sign));
        return (
          <div key={sign} className="zodiac-row">
            <span className="zsym zodiac-glyph" aria-hidden="true">{SIGN_SYMBOLS[sign]}</span>
            <div>
              <div className="zodiac-head">
                <strong>{sign}</strong> <span className="muted">· {c?.keyword}</span>
              </div>
              <div className="zodiac-meta">
                {elementOf(sign)} · <span className="zodiac-ruler">{ruler?.symbol} {ruler?.title}</span>
                {c?.line && <span className="zodiac-line"> — {c.line}</span>}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

/** `collapsible` (the live page) folds it away under a tap-to-open heading; the printout always shows it open. */
export default function ZodiacSheet({ collapsible = false }: { collapsible?: boolean }) {
  if (collapsible) {
    return (
      <details className="zodiac-sheet zodiac-collapsible no-print">
        <summary><h2>The zodiac</h2></summary>
        <Rows />
      </details>
    );
  }
  return (
    <section className="zodiac-sheet">
      <h2>The zodiac</h2>
      <Rows />
    </section>
  );
}
