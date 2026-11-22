import QRCode from 'qrcode';

/** QR code for a link as a PNG data URL. Medium error correction so printed codes survive smudges. */
export function qrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 1, width: 360 });
}
