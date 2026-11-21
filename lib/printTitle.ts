/** Browser "Save as PDF" names the file after the page title, so a one-person print is titled by their initials. */
export function printTitle(initials: string | null): string {
  if (!initials) return 'Class charts';
  const safe = initials.replace(/[^A-Za-z0-9_\-\p{L}]/gu, '');
  return safe || 'Chart';
}
