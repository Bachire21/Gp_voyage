"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";

type Req = { status: string; weight_kg: number };
type Stats = { trips_total: number; clients: number; delivered: number; rating_avg: number | null; reviews_count: number };

// Performances du GP : uniquement des chiffres calculés à partir de ses vraies demandes.
export default function Performances() {
  const { user } = useAuthGate();
  const uid = user?.id;
  const [stats, setStats] = useState<Stats | null>(null);
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      const [s, r] = await Promise.all([
        sb.rpc("gp_stats"),
        sb.from("shipment_requests").select("status, weight_kg, trips!inner(traveler_id)").eq("trips.traveler_id", uid),
      ]);
      if (s.error || r.error) { setFailed(true); return; }
      setStats(s.data as Stats);
      setReqs((r.data as unknown as Req[]) ?? []);
    })();
  }, [uid]);

  const received = reqs?.length ?? 0;
  const accepted = reqs?.filter((x) => !["pending", "refused", "cancelled", "awaiting_gp", "proposals_received"].includes(x.status)).length ?? 0;
  const kg = reqs?.filter((x) => x.status === "delivered").reduce((a, x) => a + Number(x.weight_kg), 0) ?? 0;

  return (
    <main className="stack">
      <h1>Mes performances</h1>
      {failed && <div className="error" role="alert">Impossible de charger vos performances pour le moment.</div>}
      {!stats && !failed && <span className="muted">Chargement…</span>}
      {stats && reqs && (
        <>
          <div className="tiles">
            <div className="card tile"><strong>{stats.trips_total}</strong><span className="muted">Voyages publiés</span></div>
            <div className="card tile"><strong>{received}</strong><span className="muted">Demandes reçues</span></div>
            <div className="card tile"><strong>{accepted}</strong><span className="muted">Demandes acceptées</span></div>
            <div className="card tile"><strong>{received ? `${Math.round((accepted / received) * 100)} %` : "—"}</strong><span className="muted">Taux d&apos;acceptation</span></div>
            <div className="card tile"><strong>{stats.delivered}</strong><span className="muted">Colis livrés</span></div>
            <div className="card tile"><strong>{kg}</strong><span className="muted">kg livrés</span></div>
            <div className="card tile"><strong>{stats.clients}</strong><span className="muted">Clients</span></div>
            <div className="card tile"><strong>{stats.rating_avg ?? "—"}</strong><span className="muted">{stats.reviews_count > 0 ? `Note (${stats.reviews_count} avis)` : "Aucun avis"}</span></div>
          </div>
          {received === 0 && <div className="notice">Les chiffres apparaîtront dès que vous recevrez des demandes de colis.</div>}
        </>
      )}
    </main>
  );
}
