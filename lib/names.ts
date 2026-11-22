/** "Santos, Maria" becomes "Maria Santos". Everything else is left alone. */
function normalize(full: string): string {
  const i = full.indexOf(',');
  if (i === -1) return full;
  const last = full.slice(0, i).trim();
  const first = full.slice(i + 1).trim();
  return first && last ? `${first} ${last}` : full.replace(',', ' ');
}

function words(full: string): string[] {
  const w = normalize(full).trim().split(/\s+/).filter(Boolean);
  if (w.length === 0) throw new Error('Name is empty.');
  return w;
}

const firstLetter = (s: string) => Array.from(s)[0].toUpperCase();

/** "Maria Santos" -> "Maria S." The last word is treated as the last name. A single name stays as is. */
export function displayName(full: string): string {
  const w = words(full);
  if (w.length === 1) return w[0];
  return `${w[0]} ${firstLetter(w[w.length - 1])}.`;
}

/** "Maria Santos" -> "MS". A single name gives one letter. */
export function initialsOf(full: string): string {
  const w = words(full);
  if (w.length === 1) return firstLetter(w[0]);
  return firstLetter(w[0]) + firstLetter(w[w.length - 1]);
}

/** Adds -2, -3 and so on when the initials are already taken. */
export function uniqueInitials(initials: string, taken: ReadonlySet<string>): string {
  if (!taken.has(initials)) return initials;
  for (let n = 2; ; n++) {
    const candidate = `${initials}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/** Identifies the same person across uploads: name (case and spacing ignored) plus birth date. */
export function personKey(name: string, date: string): string {
  return `${normalize(name).trim().replace(/\s+/g, ' ').toLowerCase()}|${date}`;
}
