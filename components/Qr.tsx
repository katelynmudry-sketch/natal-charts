'use client';

import { useEffect, useState } from 'react';
import { qrDataUrl } from '../lib/qr';

/** A QR code for a link, drawn in the browser. */
export default function Qr({ url, size = 120 }: { url: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    qrDataUrl(url).then((s) => { if (live) setSrc(s); }).catch(() => { if (live) setSrc(''); });
    return () => { live = false; };
  }, [url]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} width={size} height={size} alt={`QR code for ${url}`} style={{ background: '#fff' }} /> : <div style={{ width: size, height: size }} />;
}
