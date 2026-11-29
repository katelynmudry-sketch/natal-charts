import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ChartLayout from '../components/ChartLayout';
import { buildChart } from '../lib/astro/chart';

const chart = buildChart({ date: '1990-01-15', time: '08:30', zone: 'America/Toronto', latitude: 43.65, longitude: -79.38 });

describe('ChartLayout for chart-only printing', () => {
  it('draws the aspect lines straight away, with no list and no button', () => {
    const html = renderToStaticMarkup(<ChartLayout chart={chart} wheelOnly />);
    expect(html).toContain('stroke-width="1.5" opacity="0.7"');
    expect(html).not.toContain('<ul');
    expect(html).not.toContain('aspect-chip');
    expect(html).not.toContain('<button');
    expect(html).not.toContain('SOLARIUM');
  });
  it('trims the empty margin around the wheel so it prints larger', () => {
    const html = renderToStaticMarkup(<ChartLayout chart={chart} wheelOnly />);
    expect(html).toContain('viewBox="-55 48 910 708"');
  });
  it('breaks long side labels over two lines so none are cut off', () => {
    const html = renderToStaticMarkup(<ChartLayout chart={chart} wheelOnly />);
    expect(html).toContain('>how you show up<');
    expect(html).toContain('>in the world<');
  });
  it('is unchanged on the normal chart page', () => {
    const html = renderToStaticMarkup(<ChartLayout chart={chart} />);
    expect(html).toContain('Show aspects');
    expect(html).toContain('viewBox="-95 -5 990 820"');
  });
});
