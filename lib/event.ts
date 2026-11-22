import solarium from '../config/events/solarium.json';
import classFall from '../config/events/class-2026-fall.json';

export interface EventConfig {
  id: string;
  title: string;
  brands: { name: string; logo: string }[];
  hosts: { name: string; bookingUrl: string; blurb: string }[];
  colors: { primary: string; accent: string; background: string };
}

export const EVENTS: Record<string, EventConfig> = {
  solarium,
  'class-2026-fall': classFall,
};

export const isTodoValue = (v: string | undefined) => !v || v.trim().toUpperCase().startsWith('TODO');

/** Where each of us lives online. Shown at the bottom of the app and the printout. */
export const SITE_LINKS = [
  { name: 'Katelyn Mudry', label: 'solariumherbs.com', url: 'https://solariumherbs.com', logo: '/logos/solarium.png' },
  { name: 'Allissa Keane', label: 'akeane.ca', url: 'https://akeane.ca/', logo: '/logos/akeane.png' },
];
