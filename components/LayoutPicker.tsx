/** Temporary switcher for comparing page layouts. Remove once one is chosen. */
const OPTIONS = [
  { id: '', label: 'Current' },
  { id: 'a', label: 'A · Field guide' },
  { id: 'b', label: 'B · Herbarium' },
  { id: 'c', label: 'C · Sunprint' },
];

export default function LayoutPicker({ current }: { current: string }) {
  return (
    <nav className="layout-picker no-print" aria-label="Compare layouts">
      {OPTIONS.map((o) => (
        <a key={o.id} href={o.id ? `?layout=${o.id}` : '?'} aria-current={o.id === current ? 'page' : undefined}>
          {o.label}
        </a>
      ))}
    </nav>
  );
}
