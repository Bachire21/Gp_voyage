"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { rpcAdmin } from "@/lib/admin";
import { PageHead, Pill, Segmented, State, Table } from "@/components/admin/ui";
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
      <PageHead title="Annonces GP" sub="Modération : le retrait exige un motif et reste refusé s'il y a des colis en cours" />
      <div className="ad-toolbar">
        <Segmented label="Filtrer par statut" value={status} onChange={(k) => { setRows(null); setStatus(k); }} options={FILTERS} />
      </div>
      {msg && <div className={msg.type === "ok" ? "notice" : "error"} role={msg.type === "ok" ? "status" : "alert"}>{msg.text}</div>}
      <State failed={failed} loading={!failed && rows === null} empty={rows?.length === 0} failText="Impossible de charger les annonces. Vérifiez que le script 014_admin_sections.sql a été exécuté." emptyText="Aucune annonce." />
      {rows && rows.length > 0 && (
        <Table caption="Annonces des voyageurs GP" head={["Trajet", "Voyageur GP", "Départ", "Capacité", "Tarif", "Statut", "À surveiller", "Actions"]}>
          {rows.map((t) => (
            <Fragment key={t.id}>
              <tr>
                <td data-label="Trajet"><strong>{t.from_city} → {t.to_city}</strong></td>
                <td data-label="Voyageur GP">{t.traveler_name}</td>
                <td data-label="Départ">{new Date(t.flight_date + "T12:00:00").toLocaleDateString("fr-FR")}</td>
                <td data-label="Capacité">{t.kg_left}/{t.kg_total} kg</td>
                <td data-label="Tarif">{money(Number(t.price_per_kg), t.currency)}/kg</td>
                <td data-label="Statut"><Pill tone={t.status === "open" ? "done" : t.status === "cancelled" ? "bad" : "other"}>{LABEL[t.status] ?? t.status}</Pill></td>
                <td data-label="À surveiller">{t.reports_open > 0 && <Pill tone="bad">{t.reports_open} signalement{t.reports_open > 1 ? "s" : ""}</Pill>} {t.requests_active > 0 && <Pill tone="move">{t.requests_active} colis en cours</Pill>}{t.reports_open === 0 && t.requests_active === 0 && "—"}</td>
                <td className="ad-act">
                  <a className="ad-link" href={`/trajets/${t.id}`} target="_blank" rel="noopener"><ExternalLink size={14} aria-hidden="true" /> Voir</a>
                  {t.status === "open" && <button type="button" className="ad-link danger" onClick={() => { setTarget(t.id); setReason(""); setMsg(null); }}>Retirer</button>}
                </td>
              </tr>
              {target === t.id && (
                <tr className="dt-extra"><td colSpan={8}>
                  <div className="stack">
                    <label className="field full">Motif du retrait (obligatoire)
                      <textarea value={reason} maxLength={300} rows={3} onChange={(e) => setReason(e.target.value)} />
                    </label>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" className="btn" disabled={busy || reason.trim().length < 3} onClick={cancel}>{busy ? <><Loader2 size={16} className="spin" aria-hidden="true" /> Retrait…</> : "Confirmer le retrait"}</button>
                      <button type="button" className="btn secondary" disabled={busy} onClick={() => setTarget(null)}>Annuler</button>
                    </div>
                  </div>
                </td></tr>
              )}
            </Fragment>
          ))}
        </Table>
      )}
    </div>
  );
}
