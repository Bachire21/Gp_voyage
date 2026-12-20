"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, ZoomIn } from "lucide-react";
import { CropState, cropToBlob, drawCrop } from "@/lib/image";

type Props = {
  file: File;
  aspect?: number; // largeur / hauteur du cadre (1 = carré)
  round?: boolean;
  outWidth?: number;
  title?: string;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
};

const VIEW = 600; // résolution interne du canvas d'aperçu

export default function CropDialog({ file, aspect = 1, round = true, outWidth = 512, title = "Recadrer la photo", onCancel, onConfirm }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bmpRef = useRef<ImageBitmap | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [st, setSt] = useState<CropState>({ zoom: 1, cx: 0, cy: 0 });
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let alive = true;
    createImageBitmap(file)
      .then((bmp) => {
        if (!alive) return bmp.close();
        bmpRef.current = bmp;
        setSt({ zoom: 1, cx: bmp.width / 2, cy: bmp.height / 2 });
        setReady(true);
      })
      .catch(() => alive && setError("Impossible de lire cette photo."));
    return () => {
      alive = false;
      bmpRef.current?.close();
    };
  }, [file]);

  const render = useCallback(() => {
    const c = canvas.current;
    const bmp = bmpRef.current;
    if (!c || !bmp) return null;
    c.width = VIEW;
    return drawCrop(c, bmp, aspect, st);
  }, [aspect, st]);

  useEffect(() => {
    if (ready) render();
  }, [ready, render]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [onCancel]);

  function move(dxCss: number, dyCss: number) {
    const c = canvas.current;
    const info = render();
    if (!c || !info) return;
    const k = VIEW / c.getBoundingClientRect().width; // pixels du canvas par pixel d'écran
    setSt((s) => ({ ...s, cx: info.cx - (dxCss * k) / info.scale, cy: info.cy - (dyCss * k) / info.scale }));
  }

  async function confirm() {
    const bmp = bmpRef.current;
    if (!bmp) return;
    setBusy(true);
    try {
      const info = render();
      onConfirm(await cropToBlob(bmp, aspect, { ...st, cx: info?.cx ?? st.cx, cy: info?.cy ?? st.cy }, outWidth));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recadrage impossible.");
      setBusy(false);
    }
  }

  return (
    <div className="overlay" onClick={onCancel}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="crop-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="crop-title" style={{ margin: "0 0 4px", fontSize: 20 }}>{title}</h2>
        <p className="muted" style={{ margin: "0 0 12px" }}>Faites glisser la photo, puis ajustez le zoom.</p>
        {error ? (
          <div className="error" role="alert">{error}</div>
        ) : (
          <div className="crop-wrap" style={{ aspectRatio: String(aspect) }}>
            <canvas
              ref={canvas}
              className="crop-canvas"
              tabIndex={0}
              aria-label="Zone de recadrage. Utilisez les flèches du clavier pour déplacer la photo."
              onPointerDown={(e) => {
                drag.current = { x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!drag.current) return;
                move(e.clientX - drag.current.x, e.clientY - drag.current.y);
                drag.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onKeyDown={(e) => {
                const step = 12;
                if (e.key === "ArrowLeft") move(step, 0);
                else if (e.key === "ArrowRight") move(-step, 0);
                else if (e.key === "ArrowUp") move(0, step);
                else if (e.key === "ArrowDown") move(0, -step);
                else return;
                e.preventDefault();
              }}
            />
            <div className={round ? "crop-mask round" : "crop-mask"} aria-hidden="true" />
          </div>
        )}
        {!error && (
          <label className="crop-zoom">
            <ZoomIn size={20} aria-hidden="true" />
            <span className="sr-only">Zoom</span>
            <input type="range" min={1} max={3} step={0.02} value={st.zoom} onChange={(e) => setSt((s) => ({ ...s, zoom: Number(e.target.value) }))} />
          </label>
        )}
        <div className="row" style={{ marginTop: 16, gap: 10 }}>
          <button type="button" className="btn secondary" onClick={onCancel} disabled={busy}>Annuler</button>
          <button type="button" className="btn" onClick={confirm} disabled={busy || !ready || !!error}>
            {busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : "Valider"}
          </button>
        </div>
      </div>
    </div>
  );
}
