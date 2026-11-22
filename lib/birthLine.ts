const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export interface BirthDetails {
  date: string;
  time: string | null;
  placeLabel: string;
}

/** Plain-language birth details for a student to check: "July 4, 1988", "8:15 AM" (or "Birth time unknown") and the place. */
export function birthLine(b: BirthDetails): { date: string; time: string; place: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b.date);
  const date = m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : b.date;

  let time = 'Birth time unknown';
  const t = b.time ? /^(\d{1,2}):(\d{2})/.exec(b.time) : null;
  if (t) {
    const h = Number(t[1]);
    time = `${h % 12 === 0 ? 12 : h % 12}:${t[2]} ${h < 12 ? 'AM' : 'PM'}`;
  }
  return { date, time, place: b.placeLabel };
}
