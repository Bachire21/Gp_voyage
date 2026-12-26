"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

// QR code généré dans le navigateur (aucune donnée envoyée à un service tiers).
export default function QrCode({ value, label, size = 200 }: { value: string; label: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: "M" }).then((u) => alive && setSrc(u), () => alive && setSrc(null));
    return () => { alive = false; };
  }, [value, size]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={label} width={size} height={size} className="qr" /> : <div className="qr qr-wait" style={{ width: size, height: size }} aria-busy="true" />;
}
