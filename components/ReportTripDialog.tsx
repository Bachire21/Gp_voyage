"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { REPORT_REASONS, reportTrip } from "@/lib/tripActions";

// Signalement d'une annonce : le succès n'est affiché qu'après la réponse du serveur.
export default function ReportTripDialog({ tripId, onClose }: { tripId: string; onClose: () => void }) {
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await reportTrip(tripId, reason, details);
      setDone(true);
    } catch (e) {
      setError((e as Error).message || "Signalement impossible pour le moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay" onClick={() => !busy && onClose()}>
      <div className="sheet stack" role="dialog" aria-modal="true" aria-label="Signaler cette annonce" onClick={(e) => e.stopPropagation()}>
        {done ? (
          <>
            <h2 style={{ margin: 0 }}>Signalement envoyé</h2>
            <p className="muted" style={{ margin: 0 }}>Merci. L&apos;équipe GP VOYAGE examinera cette annonce.</p>
            <button className="btn" onClick={onClose}>Fermer</button>
          </>
        ) : (
          <>
            <h2 style={{ margin: 0 }}>Signaler cette annonce</h2>
            <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
              {REPORT_REASONS.map((r) => (
                <label key={r} className="check"><input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} /><span>{r}</span></label>
              ))}
            </fieldset>
            <label className="field">Précisions (facultatif)
              <textarea value={details} maxLength={500} onChange={(e) => setDetails(e.target.value)} />
            </label>
            {error && <div className="error" role="alert">{error}</div>}
            <button className="btn danger" onClick={send} disabled={busy}>{busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : "Envoyer le signalement"}</button>
            <button className="btn secondary" onClick={onClose} disabled={busy}>Annuler</button>
          </>
        )}
      </div>
    </div>
  );
}
