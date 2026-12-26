"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import QrCode from "@/components/QrCode";
import { QrKind, buildQr } from "@/lib/qr";

// Le client montre (ou envoie) ce QR : à son GP pour la prise en charge, à son destinataire pour la livraison.
export default function ClientCodeCard({ kind, requestId, code, title, text, shareText, done }: {
  kind: QrKind; requestId: string; code: string; title: string; text: string; shareText?: string; done?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const msg = `${shareText ?? ""} Code : ${code}`.trim();
    try {
      if (navigator.share) { await navigator.share({ text: msg }); return; }
      await navigator.clipboard.writeText(msg);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* partage annulé : rien à afficher */ }
  }
  return (
    <div className="card stack">
      <h2>{title}</h2>
      {done ? (
        <div className="notice" role="status"><Check size={16} aria-hidden="true" /> Étape validée.</div>
      ) : (
        <>
          <QrCode value={buildQr(kind, requestId, code)} label={`QR code ${kind === "p" ? "de prise en charge" : "de livraison"}`} />
          <div className="code" aria-label={`Code ${code.split("").join(" ")}`}>{code}</div>
          <span className="muted">{text}</span>
          {shareText && (
            <button type="button" className="btn secondary" onClick={share}>
              {copied ? <><Copy size={18} aria-hidden="true" />&nbsp;Copié</> : <><Share2 size={18} aria-hidden="true" />&nbsp;Envoyer le code au destinataire</>}
            </button>
          )}
        </>
      )}
    </div>
  );
}
