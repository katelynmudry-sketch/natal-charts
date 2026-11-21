import type { PrivateRecord } from './records';

const quote = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** Name,Contact,Link file for mail merge. Built in the browser and saved to the device only. */
export function linksCsv(records: PrivateRecord[], origin: string): string {
  const lines = records.map((r) => [quote(r.fullName), quote(r.contact), `${origin}/c/${r.slug}`].join(','));
  return ['Name,Contact,Link', ...lines].join('\n') + '\n';
}
