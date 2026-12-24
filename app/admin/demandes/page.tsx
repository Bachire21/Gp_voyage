"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { rpcAdmin } from "@/lib/admin";
import { STATUS_LABEL, money } from "@/lib/format";

type R = { id: string; status: string; from_city: string; to_city: string; weight_kg: number; transport_price: number | null; currency: string | null; created_at: string; sender_name: string; gp_name: string | null };
const FILTERS: [string, string][] = [["", "Toutes"], ["wait", "En attente"], ["move", "En cours"], ["done", "Livrées"], ["issue", "Problèmes"]];

// Vue d'ensemble des demandes de colis (lecture seule) ; le détail s'ouvre dans la fiche du colis.
export default function Demandes() {
  const [rows, setRows] = useState<R[] | null>(null);
  const [group, setGroup] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    rpcAdmin<R[]>("admin_requests_list", { p_group: group, p_limit: 100 }).then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => setFailed(true));
  }, [group]);

  return (
    <div className="stack">
      <h1>Demandes de colis</h1>
      <div className="chips" role="group" aria-label="Filtrer par état">
        {FILTERS.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={group === k} onClick={() => { setRows(null); setGroup(k); }}>{l}</button>)}
      </div>
      {failed && <div className="error" role="alert">Impossible de charger les demandes. Vérifiez que le script 014_admin_sections.sql a été exécuté.</div>}
      {!failed && rows === null && <span className="muted">Chargement…</span>}
      {rows?.length === 0 && <div className="notice">Aucune demande.</div>}
      {rows?.map((r) => (
        <Link key={r.id} href={`/mes-colis/${r.id}`} className="card gp-row" target="_blank">
          <span className="gp-row-main">
            <strong>Colis #GPV-{r.id.slice(0, 8).toUpperCase()} · {r.from_city} → {r.to_city}</strong>
            <span className="muted">{r.sender_name} → {r.gp_name ?? "GP non choisi"} · {r.weight_kg} kg{r.transport_price !== null && r.currency ? ` · ${money(Number(r.transport_price), r.currency)}` : ""}</span>
            <span className="muted">{STATUS_LABEL[r.status] ?? r.status} · {new Date(r.created_at).toLocaleDateString("fr-FR")}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}
