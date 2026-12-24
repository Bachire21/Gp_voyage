"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { downloadInvoice } from "@/lib/invoice";

// Télécharge la facture PDF d'une demande ; l'erreur éventuelle est affichée, jamais un faux téléchargement.
export default function InvoiceButton({ requestId, className = "btn secondary", compact = false }: { requestId: string; className?: string; compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setErr(null);
    try {
      await downloadInvoice(requestId);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className={compact ? "icon-btn" : className} onClick={go} disabled={busy} aria-label="Télécharger la facture en PDF" title="Télécharger la facture en PDF">
        {busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : <FileDown size={compact ? 22 : 18} aria-hidden="true" />}
        {!compact && <>&nbsp;Télécharger la facture (PDF)</>}
      </button>
      {err && <span className="error" role="alert">{err}</span>}
    </>
  );
}
