"use client";

import { useCallback, useState } from "react";
import { Loader2, ScanLine } from "lucide-react";
import QrScanner from "@/components/QrScanner";
import { QrKind, codeFromScan } from "@/lib/qr";

// Saisie du code à 6 chiffres OU scan du QR code. Le serveur reste seul juge : ici on filtre seulement un QR d'un autre colis ou d'une autre remise.
export default function CodeEntry({ kind, requestId, title, label, submitLabel, help, busy, onSubmit }: {
  kind: QrKind; requestId: string; title: string; label: string; submitLabel: string; help: string; busy: boolean; onSubmit: (code: string) => void | Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanErr, setScanErr] = useState<string | null>(null);

  const onScan = useCallback((text: string) => {
    setScanning(false);
    const r = codeFromScan(text, kind, requestId);
    if (r.error) { setScanErr(r.error); return; }
    setScanErr(null);
    setCode(r.code!);
    onSubmit(r.code!); // QR valide pour ce colis : envoi au serveur, qui revérifie le code
  }, [kind, requestId, onSubmit]);

  return (
    <div className="card stack">
      <h2>{title}</h2>
      {scanning ? (
        <QrScanner onScan={onScan} onClose={() => setScanning(false)} />
      ) : (
        <>
          <button type="button" className="btn secondary" onClick={() => { setScanErr(null); setScanning(true); }}>
            <ScanLine size={18} aria-hidden="true" />&nbsp;Scanner le QR code
          </button>
          <label className="field">
            {label}
            <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          </label>
          {scanErr && <div className="error" role="alert">{scanErr}</div>}
          <button className="btn" onClick={() => onSubmit(code)} disabled={busy || code.length < 6}>
            {busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : submitLabel}
          </button>
          <span className="muted">{help}</span>
        </>
      )}
    </div>
  );
}
