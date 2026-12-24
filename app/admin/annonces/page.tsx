"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { rpcAdmin } from "@/lib/admin";
import { money } from "@/lib/format";

type T = { id: string; from_city: string; to_city: string; flight_date: string; kg_total: number; kg_left: number; price_per_kg: number; currency: string; status: string; traveler_name: string; reports_open: number; requests_active: number };
const FILTERS: [string, string][] = [["", "Toutes"], ["open", "Ouvertes"], ["closed", "Clôturées"], ["cancelled", "Retirées"]];
const LABEL: Record<string, string> = { open: "Ouverte", closed: "Clôturée", cancelled: "Retirée" };

// Modération des annonces : liste complète et retrait (motif obligatoire, refusé s'il reste des colis en cours).
export default function Annonces() {
  const [rows, setRows] = useState<T[] | null>(null);
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(() => {
    setFailed(false);
    rpcAdmin<T[]>("admin_trips_list", { p_status: status, p_limit: 100 }).then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => setFailed(true));
  }, [status]);
  useEffect(() => load(), [load]);

  async function cancel() {
    if (!target) return;
    setBusy(true);
    setMsg(null);
    try {
      await rpcAdmin("admin_trip_cancel", { p_trip: target, p_reason: reason });
      setMsg({ type: "ok", text: "Annonce retirée." });
      setTarget(null);
      setReason("");
      load();
    } catch (e) {
      setMsg({ type: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <h1>Annonces GP</h1>
      <div className="chips" role="group" aria-label="Filtrer par statut">
        {FILTERS.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={status === k} onClick={() => { setRows(null); setStatus(k); }}>{l}</button>)}
      </div>
      {msg && <div className={msg.type === "ok" ? "notice" : "error"} role={msg.type === "ok" ? "status" : "alert"}>{msg.text}</div>}
      {failed && <div className="error" role="alert">Impossible de charger les annonces. Vérifiez que le script 014_admin_sections.sql a été exécuté.</div>}
      {!failed && rows === null && <span className="muted">Chargement…</span>}
      {rows?.length === 0 && <div className="notice">Aucune annonce.</div>}
      {rows?.map((t) => (
        <div key={t.id} className="card stack">
          <div className="row"><strong>{t.from_city} → {t.to_city}</strong><span className={`pill ${t.status === "open" ? "pill-done" : "pill-other"}`}>{LABEL[t.status] ?? t.status}</span></div>
          <span className="muted">{t.traveler_name} · départ {new Date(t.flight_date + "T12:00:00").toLocaleDateString("fr-FR")} · {t.kg_left}/{t.kg_total} kg · {money(Number(t.price_per_kg), t.currency)}/kg</span>
          {(t.reports_open > 0 || t.requests_active > 0) && (
            <span className="muted">{t.reports_open > 0 ? `${t.reports_open} signalement${t.reports_open > 1 ? "s" : ""} ouvert${t.reports_open > 1 ? "s" : ""}` : ""}{t.reports_open > 0 && t.requests_active > 0 ? " · " : ""}{t.requests_active > 0 ? `${t.requests_active} colis en cours` : ""}</span>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a className="btn secondary" href={`/trajets/${t.id}`} target="_blank" rel="noopener"><ExternalLink size={16} aria-hidden="true" />&nbsp;Voir</a>
            {t.status === "open" && <button type="button" className="btn secondary" onClick={() => { setTarget(t.id); setReason(""); setMsg(null); }}>Retirer l&apos;annonce</button>}
          </div>
          {target === t.id && (
            <div className="stack">
              <label className="field full">Motif du retrait (obligatoire)
                <textarea value={reason} maxLength={300} rows={3} onChange={(e) => setReason(e.target.value)} />
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn" disabled={busy || reason.trim().length < 3} onClick={cancel}>{busy ? <><Loader2 size={16} className="spin" aria-hidden="true" /> Retrait…</> : "Confirmer le retrait"}</button>
                <button type="button" className="btn secondary" disabled={busy} onClick={() => setTarget(null)}>Annuler</button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
