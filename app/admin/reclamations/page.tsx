"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PageHead, State } from "@/components/admin/ui";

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
      <PageHead title="Réclamations" sub="Chaque clôture exige une réponse écrite, envoyée au client et journalisée" />
      {error && <div className="error" role="alert">{error}</div>}
      {reports === null && !error && <State loading failText="" emptyText="" />}
      {reports?.length === 0 && <div className="ad-empty">Aucun signalement ouvert.</div>}
      {reports && reports.length > 0 && <span className="ad-count">{reports.length} signalement{reports.length > 1 ? "s" : ""} ouvert{reports.length > 1 ? "s" : ""}</span>}
      {reports?.map((r) => (
        <article key={r.id} className="ad-card ad-pad ad-claim">
          <div className="ad-card-head">
            <h2>{r.reason}</h2>
            <span className="ad-count">{new Date(r.created_at).toLocaleString("fr-FR")}</span>
          </div>
          {r.details && <p className="ad-quote">{r.details}</p>}
          <p className="ad-count">{r.trip_id ? <>Annonce signalée : <a className="ad-link" href={`/trajets/${r.trip_id}`} target="_blank" rel="noopener">voir l&apos;annonce</a></> : <>Colis : <a className="ad-link" href={`/mes-colis/${r.request_id}`} target="_blank" rel="noopener">GPV-{(r.request_id ?? "").slice(0, 8).toUpperCase()}</a></>}</p>
          <label className="stack" style={{ gap: 6 }}>
            <span className="ad-label">Réponse pour le client (obligatoire{r.request_id ? "" : ", non envoyée pour une annonce signalée"})</span>
            <textarea rows={3} maxLength={1000} value={notes[r.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} />
          </label>
          <div><button className="btn" disabled={busy === r.id} onClick={() => resolve(r.id)}>{busy === r.id ? "Envoi…" : "Répondre et clôturer"}</button></div>
        </article>
      ))}
    </div>
  );
}
