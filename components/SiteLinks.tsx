import { SITE_LINKS } from '../lib/event';

export default function SiteLinks() {
  return (
    <p className="site-links">
      {SITE_LINKS.map((l, i) => (
        <span key={l.url}>
          {i > 0 && <span className="muted"> · </span>}
          <strong>{l.name}</strong> at <a href={l.url} target="_blank" rel="noreferrer">{l.label}</a>
        </span>
      ))}
    </p>
  );
}
