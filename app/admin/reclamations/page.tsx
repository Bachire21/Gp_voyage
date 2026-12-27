"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Report = { id: string; reason: string; details: string | null; request_id: string | null; trip_id: string | null; created_at: string };

// Signalements ouverts. Seuls les administrateurs y ont accès. La clôture exige une réponse écrite,
// envoyée au client dans l'application (fonction admin_report_resolve, journalisée).
export default function Reclamations() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase().from("reports").select("id, reason, details, request_id, trip_id, created_at").eq("status", "open").order("created_at");
    if (error) setError("Impossible de charger les signalements.");
    else setReports((data as Report[]) ?? []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function resolve(id: string) {
    const note = (notes[id] ?? "").trim();
    if (note.length < 3) {
      setError("Écrivez une réponse avant de clôturer.");
      return;
    }
    setBusy(id);
    const { error } = await supabase().rpc("admin_report_resolve", { p_report: id, p_note: note });
    setBusy(null);
    if (error) setError(error.message);
    else {
      setError(null);
      load();
    }
  }

  return (
    <div className="stack">
      <h1>Réclamations</h1>
      {error && <div className="error" role="alert">{error}</div>}
      {reports === null && !error && <span className="muted">Chargement…</span>}
      {reports?.length === 0 && <div className="notice">Aucun signalement ouvert.</div>}
      {reports?.map((r) => (
        <div key={r.id} className="card stack">
          <span><strong>{r.reason}</strong>{r.details ? ` : ${r.details}` : ""}</span>
          <span className="muted">{r.trip_id ? <>Annonce : <a className="inline-link" href={`/trajets/${r.trip_id}`} target="_blank" rel="noopener">voir l&apos;annonce</a></> : `Colis : ${r.request_id ?? "aucun"}`} · {new Date(r.created_at).toLocaleString("fr-FR")}</span>
          <label className="stack" style={{ gap: 4 }}>
            <span className="muted">Réponse pour le client (obligatoire{r.request_id ? "" : ", non envoyée pour une annonce signalée"})</span>
            <textarea rows={3} maxLength={1000} value={notes[r.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} />
          </label>
          <button className="btn" disabled={busy === r.id} onClick={() => resolve(r.id)}>{busy === r.id ? "Envoi…" : "Répondre et clôturer"}</button>
        </div>
      ))}
    </div>
  );
}
