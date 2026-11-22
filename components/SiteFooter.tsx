import { SITE_LINKS } from '../lib/event';

/** Closing footer: each host's logo, name and website. */
export default function SiteFooter() {
  return (
    <footer className="site-footer">
      {SITE_LINKS.map((l) => (
        <div key={l.url} className="site-footer-item">
          <span className="logo-plate"><img src={l.logo} alt={`${l.name} logo`} /></span>
          <p>
            <strong>{l.name}</strong>
            <a href={l.url} target="_blank" rel="noreferrer">{l.label}</a>
          </p>
        </div>
      ))}
    </footer>
  );
}
