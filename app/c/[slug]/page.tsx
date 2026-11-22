import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ChartLayout from '../../../components/ChartLayout';
import FeatureCards from '../../../components/FeatureCards';
import Sidebar from '../../../components/Sidebar';
import Notes from '../../../components/Notes';
import SiteLinks from '../../../components/SiteLinks';
import ZodiacSheet from '../../../components/ZodiacSheet';
import Booking from '../../../components/Booking';
import LayoutPicker from '../../../components/LayoutPicker';
import PageActions from '../../../components/PageActions';
import { loadChartPage } from '../../../lib/chartPage';
import { EVENTS } from '../../../lib/event';
import { activeStore } from '../../../lib/store';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Solarium Astrology',
  robots: { index: false, follow: false },
};

export default async function ChartPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ layout?: string }>;
}) {
  const { slug } = await params;
  const { layout: wanted } = await searchParams;
  const layout = wanted === 'a' || wanted === 'b' || wanted === 'c' ? wanted : '';
  const pub = await loadChartPage(slug, activeStore);
  if (!pub) notFound();

  const event = EVENTS[pub.event] ?? EVENTS.solarium;
  const first = pub.displayName.split(' ')[0];

  return (
    <main className="page" data-layout={layout || undefined}>
      <LayoutPicker current={layout} />
      <PageActions />
      <header className="header">
        <p className="brand">{event.brands.map((b) => b.name).join(' × ').toUpperCase()}</p>
        <h1>{pub.displayName}</h1>
      </header>
      <div className="layout">
        <div className="main-col">
          <ChartLayout chart={pub.chart} />
          <FeatureCards chart={pub.chart} ally={pub.herbalAlly} />
          <ZodiacSheet collapsible />
          <Notes slug={pub.slug} firstName={first} />
          <Booking event={event} />
          <SiteLinks />
        </div>
        <Sidebar chart={pub.chart} />
      </div>
    </main>
  );
}
