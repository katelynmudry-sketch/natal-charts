import { birthLine, type BirthDetails as Birth } from '../lib/birthLine';

/** The details the chart was calculated from, so each student can check them. */
export default function BirthDetails({ birth }: { birth: Birth }) {
  const b = birthLine(birth);
  return (
    <div className="birth">
      <p className="birth-line">
        <span>Born {b.date}</span>
        <span>{b.time}</span>
        <span>{b.place}</span>
      </p>
    </div>
  );
}
