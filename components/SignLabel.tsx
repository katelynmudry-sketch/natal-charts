import { SIGN_SYMBOLS, type Sign } from '../lib/astro/util';

/** A sign name with its zodiac symbol beside it, such as "♌︎ Leo". */
export default function SignLabel({ sign }: { sign: Sign }) {
  return (
    <>
      <span className="zsym" aria-hidden="true">{SIGN_SYMBOLS[sign]}</span> {sign}
    </>
  );
}
