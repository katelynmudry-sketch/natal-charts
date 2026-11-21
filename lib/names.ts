function words(full: string): string[] {
  const w = full.trim().split(/\s+/).filter(Boolean);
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
