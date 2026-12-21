"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Dashboard, rpcAdmin } from "@/lib/admin";

// Tableau de bord : tous les chiffres viennent de la base de données (fonction admin_dashboard).
export default function AdminDashboard() {
  const [d, setD] = useState<Dashboard | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    rpcAdmin<Dashboard>("admin_dashboard").then(setD).catch(() => setFailed(true));
  }, []);

  const todo = d ? d.gp_pending + d.gp_in_review + d.gp_needs_info : 0;

  return (
    <div className="stack">
      <h1>Tableau de bord</h1>
      {failed && <div className="error" role="alert">Impossible de charger les chiffres pour le moment.</div>}
      {!failed && !d && <span className="muted">Chargement…</span>}
      {d && (
        <>
          <Link href="/admin/gp" className="card stack" style={{ textDecoration: "none", color: "inherit" }}>
            <h2>Validation des comptes GP</h2>
            <span>{todo === 0 ? "Aucun dossier à traiter." : `${todo} dossier${todo > 1 ? "s" : ""} à traiter`}</span>
            <span className="muted">En attente : {d.gp_pending} · En cours de vérification : {d.gp_in_review} · Informations demandées : {d.gp_needs_info}</span>
          </Link>

          <h2>Utilisateurs</h2>
          <div className="tiles">
            <div className="card tile"><strong>{d.users_total}</strong><span className="muted">Comptes</span></div>
            <div className="card tile"><strong>{d.clients}</strong><span className="muted">Clients</span></div>
            <div className="card tile"><strong>{d.gps_approved}</strong><span className="muted">GP validés</span></div>
            <div className="card tile"><strong>{d.gp_rejected}</strong><span className="muted">GP refusés</span></div>
          </div>

          <h2>Activité</h2>
          <div className="tiles">
            <div className="card tile"><strong>{d.trips_open}</strong><span className="muted">Trajets ouverts</span></div>
            <div className="card tile"><strong>{d.requests_open}</strong><span className="muted">Demandes ouvertes</span></div>
            <div className="card tile"><strong>{d.requests_active}</strong><span className="muted">Colis en cours</span></div>
            <div className="card tile"><strong>{d.requests_delivered}</strong><span className="muted">Colis livrés</span></div>
            <Link href="/admin/reclamations" className="card tile"><strong>{d.reports_open}</strong><span className="muted">Signalements ouverts</span></Link>
          </div>
        </>
      )}
    </div>
  );
}
