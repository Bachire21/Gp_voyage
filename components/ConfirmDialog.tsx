"use client";

import { useEffect } from "react";
import { Loader2 } from "lucide-react";

type Props = {
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmDialog({ title, text, confirmLabel, danger, busy, onConfirm, onCancel }: Props) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onCancel();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [busy, onCancel]);

  return (
    <div className="overlay" onClick={() => !busy && onCancel()}>
      <div className="sheet" role="alertdialog" aria-modal="true" aria-labelledby="cf-title" aria-describedby="cf-text" onClick={(e) => e.stopPropagation()}>
        <h2 id="cf-title" style={{ margin: "0 0 8px", fontSize: 20 }}>{title}</h2>
        <p id="cf-text" className="muted" style={{ margin: "0 0 20px" }}>{text}</p>
        <div className="stack">
          <button type="button" className={danger ? "btn danger" : "btn"} onClick={onConfirm} disabled={busy}>
            {busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : confirmLabel}
          </button>
          <button type="button" className="btn secondary" onClick={onCancel} disabled={busy}>Annuler</button>
        </div>
      </div>
    </div>
  );
}
