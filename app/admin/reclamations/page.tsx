"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Report = { id: string; reason: string; request_id: string | null; created_at: string };

// Signalements ouverts (fonction déjà existante, déplacée ici). Seuls les administrateurs y ont accès (règles RLS).
export default function Reclamations() {
  const [reports, setReports] = useState<Report[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase().from("reports").select("id, reason, request_id, created_at").eq("status", "open").order("created_at");
    if (error) setError("Impossible de charger les signalements.");
    else setReports((data as Report[]) ?? []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  async function close(id: string) {
    const { error } = await supabase().from("reports").update({ status: "closed" }).eq("id", id);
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
          <span>{r.reason}</span>
          <span className="muted">Colis : {r.request_id ?? "aucun"} · {new Date(r.created_at).toLocaleString("fr-FR")}</span>
          <button className="btn secondary" onClick={() => close(r.id)}>Marquer comme traité</button>
        </div>
      ))}
    </div>
  );
}
