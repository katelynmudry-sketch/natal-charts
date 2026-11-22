import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ChartLayout from '../../../components/ChartLayout';
import ChartZoom from '../../../components/ChartZoom';
import FeatureCards from '../../../components/FeatureCards';
import Sidebar from '../../../components/Sidebar';
import Notes from '../../../components/Notes';
import BirthDetails from '../../../components/BirthDetails';
import SiteFooter from '../../../components/SiteFooter';
import ZodiacSheet from '../../../components/ZodiacSheet';
import Booking from '../../../components/Booking';
import PageActions from '../../../components/PageActions';
import { loadChartPage } from '../../../lib/chartPage';
import { EVENTS } from '../../../lib/event';
import { activeStore } from '../../../lib/store';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Solarium Astrology',
  robots: { index: false, follow: false },
};

export default async function ChartPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pub = await loadChartPage(slug, activeStore);
  if (!pub) notFound();

  // Only the date, time and place label are read from the private record, so the student can check them. Never the contact, full name or coordinates.
  let birth: { date: string; time: string | null; placeLabel: string } | null = null;
  try {
    const rec = await activeStore.getPrivate(slug);
    if (rec) birth = { date: rec.date, time: rec.time, placeLabel: rec.placeLabel };
  } catch {
    birth = null;
  }

  const event = EVENTS[pub.event] ?? EVENTS.solarium;
  const first = pub.displayName.split(' ')[0];

  return (
    <main className="page" data-layout="a">
      <div className="topbar no-print">
        <div className="brand-lockup">
          <span className="logo-badge"><img src="/logos/solarium-flower.svg" alt="Solarium" /></span>
          <p className="brand">{event.brands.map((b) => b.name).join(' × ').toUpperCase()}</p>
        </div>
        <PageActions />
      </div>
      <header className="header">
        <p className="brand print-brand">{event.brands.map((b) => b.name).join(' × ').toUpperCase()}</p>
        <h1>{pub.displayName}</h1>
        {birth && <BirthDetails birth={birth} />}
      </header>
      <div className="layout">
        <div className="main-col">
          <ChartZoom><ChartLayout chart={pub.chart} /></ChartZoom>
          <FeatureCards chart={pub.chart} ally={pub.herbalAlly} />
          <ZodiacSheet collapsible />
          <Notes slug={pub.slug} firstName={first} />
          <Booking event={event} />
          <div className="no-print page-footer"><SiteFooter /></div>
        </div>
        <Sidebar chart={pub.chart} hideInPrint collapsible />
      </div>
      {/* Print only: the same second page as the class printout, planets beside the zodiac cheat sheet. Paper is always white mode. */}
      <div className="print-only print-page-two">
        <header className="header">
          <p className="brand">{event.brands.map((b) => b.name).join(' × ').toUpperCase()}</p>
          <h1>{pub.displayName}</h1>
        </header>
        <div className="layout">
          <Sidebar chart={pub.chart} full />
          <div className="print-right">
            <ZodiacSheet />
            <SiteFooter />
          </div>
        </div>
      </div>
    </main>
  );
}
