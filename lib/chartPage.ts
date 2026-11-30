import { withCurrentSect } from './astro/chart';
import type { PublicChart } from './records';
import type { Store } from './store';

const SLUG = /^[A-Za-z0-9_-]{6,64}$/;

/** Loads the public chart for a link. Only the public file is ever read here. */
export async function loadChartPage(slug: string, store: Store): Promise<PublicChart | null> {
  if (!SLUG.test(slug)) return null;
  const pub = await store.getPublic(slug);
  return pub && { ...pub, chart: withCurrentSect(pub.chart) };
}
