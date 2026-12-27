"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { rpcAdmin } from "@/lib/admin";
import { PageHead, Pill, Segmented, State, Table, requestTone } from "@/components/admin/ui";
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
      <PageHead title="Demandes de colis" sub="Vue d'ensemble en lecture seule ; la fiche s'ouvre dans un nouvel onglet" />
      <div className="ad-toolbar">
        <Segmented label="Filtrer par état" value={group} onChange={(k) => { setRows(null); setGroup(k); }} options={FILTERS} />
      </div>
      <State failed={failed} loading={!failed && rows === null} empty={rows?.length === 0} failText="Impossible de charger les demandes. Vérifiez que le script 014_admin_sections.sql a été exécuté." emptyText="Aucune demande." />
      {rows && rows.length > 0 && (
        <Table caption="Demandes de colis" head={["Référence", "Trajet", "Client → GP", "Poids", "Prix", "Statut", "Date", ""]}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td data-label="Référence" className="ad-mono"><strong>GPV-{r.id.slice(0, 8).toUpperCase()}</strong></td>
              <td data-label="Trajet">{r.from_city} → {r.to_city}</td>
              <td data-label="Client → GP">{r.sender_name} → {r.gp_name ?? <span className="muted">GP non choisi</span>}</td>
              <td data-label="Poids">{r.weight_kg} kg</td>
              <td data-label="Prix">{r.transport_price !== null && r.currency ? money(Number(r.transport_price), r.currency) : "—"}</td>
              <td data-label="Statut"><Pill tone={requestTone(r.status)}>{STATUS_LABEL[r.status] ?? r.status}</Pill></td>
              <td data-label="Date">{new Date(r.created_at).toLocaleDateString("fr-FR")}</td>
              <td className="ad-act"><Link href={`/mes-colis/${r.id}`} target="_blank" className="ad-link">Ouvrir <ChevronRight size={14} aria-hidden="true" /></Link></td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
