"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, X } from "lucide-react";

// Scan caméra (HTTPS requis). Si la caméra est refusée ou absente, un message l'indique : la saisie du code reste toujours possible.
export default function QrScanner({ onScan, onClose }: { onScan: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let alive = true;
    const canvas = document.createElement("canvas");
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setErr("La caméra n'est pas disponible sur cet appareil. Saisissez le code à 6 chiffres."); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      } catch {
        setErr("Accès à la caméra refusé. Autorisez-la dans le navigateur ou saisissez le code à 6 chiffres.");
        return;
      }
      if (!alive || !video.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      video.current.srcObject = stream;
      await video.current.play().catch(() => {});
      const tick = () => {
        const v = video.current;
        if (!alive || !v) return;
        if (v.readyState >= 2 && v.videoWidth > 0 && !done.current) {
          const w = Math.min(640, v.videoWidth);
          const h = Math.round((v.videoHeight / v.videoWidth) * w);
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(v, 0, 0, w, h);
            const res = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
            if (res?.data) { done.current = true; onScan(res.data); return; }
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => { alive = false; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onScan]);

  return (
    <div className="stack scanner" role="dialog" aria-label="Scanner un QR code">
      {err ? <div className="error" role="alert">{err}</div> : (
        <div className="scan-view"><video ref={video} playsInline muted aria-label="Aperçu de la caméra" /><span className="scan-frame" aria-hidden="true" /></div>
      )}
      {!err && <span className="muted"><Camera size={16} aria-hidden="true" /> Placez le QR code du client dans le cadre.</span>}
      <button type="button" className="btn secondary" onClick={onClose}><X size={18} aria-hidden="true" />&nbsp;Fermer la caméra</button>
    </div>
  );
}
