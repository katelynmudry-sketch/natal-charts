import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ChartLayout from '../components/ChartLayout';
import { buildChart } from '../lib/astro/chart';

const chart = buildChart({ date: '1990-01-15', time: '08:30', zone: 'America/Toronto', latitude: 43.65, longitude: -79.38 });

describe('ChartLayout for chart-only printing', () => {
  it('shows aspects straight away, spelled out, with no button', () => {
    const html = renderToStaticMarkup(<ChartLayout chart={chart} printAspects />);
    expect(html).toContain('class="aspect-table"');
    expect(html).toMatch(/(Sun|Moon|Mercury|Venus|Mars) (<[^>]+>)*(conjunction|opposition|square|trine|sextile)/);
    expect(html).not.toContain('<button');
    expect(html).not.toContain('SOLARIUM');
  });
  it('is unchanged on the normal chart page', () => {
    const html = renderToStaticMarkup(<ChartLayout chart={chart} />);
    expect(html).toContain('Show aspects');
    expect(html).not.toContain('aspect-table');
  });
});
