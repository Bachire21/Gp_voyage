"use client";

import { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, Megaphone, Package, Star, Users, Wallet, Weight } from "lucide-react";
import PageBar from "@/components/PageBar";
import EmptyState from "@/components/EmptyState";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import { money } from "@/lib/format";
import { tr } from "@/lib/i18n";

type Req = { status: string; weight_kg: number; transport_price: number | null; currency: string | null };
type Stats = { trips_total: number; clients: number; delivered: number; rating_avg: number | null; reviews_count: number };

const WAIT = ["pending", "awaiting_gp", "proposals_received"];
const LOST = ["refused", "cancelled", "expired"];
const DONE = ["delivered", "closed"];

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
        sb.from("shipment_requests").select("status, weight_kg, transport_price, currency, trips!inner(traveler_id)").eq("trips.traveler_id", uid),
      ]);
      if (s.error || r.error) { setFailed(true); return; }
      setStats(s.data as Stats);
      setReqs((r.data as unknown as Req[]) ?? []);
    })();
  }, [uid]);

  const received = reqs?.length ?? 0;
  const waiting = reqs?.filter((x) => WAIT.includes(x.status)).length ?? 0;
  const lost = reqs?.filter((x) => LOST.includes(x.status)).length ?? 0;
  const done = reqs?.filter((x) => DONE.includes(x.status)).length ?? 0;
  const accepted = received - waiting - lost;
  const running = Math.max(0, accepted - done);
  const answered = received - waiting;
  const rate = answered > 0 ? Math.round((accepted / answered) * 100) : null;
  const kg = Math.round((reqs?.filter((x) => x.status === "delivered").reduce((a, x) => a + Number(x.weight_kg), 0) ?? 0) * 10) / 10;
  // Gains = prix du transport des colis livrés, par devise (les frais de service ne vont pas au GP).
  const gains = new Map<string, number>();
  for (const x of reqs ?? []) if (x.status === "delivered" && x.transport_price !== null && x.currency) gains.set(x.currency, (gains.get(x.currency) ?? 0) + Number(x.transport_price));
  const pct = (n: number) => (received ? (n / received) * 100 : 0);

  return (
    <>
      <PageBar title={tr("Mes performances")} Icon={BarChart3} back="/gp" />
      <main className="stack">
        {failed && <div className="error" role="alert">{tr("Impossible de charger vos performances pour le moment.")}</div>}
        {!stats && !failed && <span className="muted">{tr("Chargement…")}</span>}
        {stats && reqs && received === 0 && stats.trips_total === 0 && (
          <EmptyState Icon={BarChart3} title={tr("Pas encore de statistiques")} text={tr("Publiez un trajet : vos chiffres apparaîtront dès les premières demandes de colis.")} href="/publier" action={tr("Publier un trajet")} />
        )}
        {stats && reqs && !(received === 0 && stats.trips_total === 0) && (
          <>
            <section className="perf-hero">
              <div className="perf-rating">
                <span className="perf-big">{stats.rating_avg ?? "—"}</span>
                <span className="perf-stars" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={16} fill={stats.rating_avg && stats.rating_avg >= i - 0.5 ? "#f2a900" : "none"} color="#f2a900" />)}
                </span>
                <span>{stats.reviews_count > 0 ? `${stats.reviews_count} ${tr("avis")}` : tr("Aucun avis")}</span>
              </div>
              <div className="perf-rate">
                <span>{tr("Taux d'acceptation")}</span>
                <strong>{rate === null ? "—" : `${rate} %`}</strong>
                <span className="perf-bar" role="img" aria-label={rate === null ? tr("Aucune demande traitée") : `${rate} %`}><i style={{ width: `${rate ?? 0}%` }} /></span>
              </div>
            </section>

            <section className="perf-grid">
              <div className="card perf-tile"><Megaphone size={20} aria-hidden="true" /><strong>{stats.trips_total}</strong><span className="muted">{tr("Voyages publiés")}</span></div>
              <div className="card perf-tile"><Package size={20} aria-hidden="true" /><strong>{received}</strong><span className="muted">{tr("Demandes reçues")}</span></div>
              <div className="card perf-tile"><CheckCircle2 size={20} aria-hidden="true" /><strong>{stats.delivered}</strong><span className="muted">{tr("Colis livrés")}</span></div>
              <div className="card perf-tile"><Users size={20} aria-hidden="true" /><strong>{stats.clients}</strong><span className="muted">{tr("Clients")}</span></div>
              <div className="card perf-tile"><Weight size={20} aria-hidden="true" /><strong>{kg}</strong><span className="muted">{tr("kg livrés")}</span></div>
              <div className="card perf-tile"><Wallet size={20} aria-hidden="true" />
                {gains.size === 0 ? <strong>—</strong> : [...gains].map(([c, v]) => <strong key={c}>{money(v, c)}</strong>)}
                <span className="muted">{tr("Gains (colis livrés)")}</span>
              </div>
            </section>

            {received > 0 && (
              <section className="card stack">
                <h2>{tr("Répartition des demandes")}</h2>
                <div className="perf-split" role="img" aria-label={`${waiting} en attente, ${running} en cours, ${done} livrées, ${lost} refusées ou annulées`}>
                  <i style={{ width: `${pct(waiting)}%`, background: "#f2a900" }} />
                  <i style={{ width: `${pct(running)}%`, background: "#2f80ed" }} />
                  <i style={{ width: `${pct(done)}%`, background: "#0b5d3b" }} />
                  <i style={{ width: `${pct(lost)}%`, background: "#c0c8c3" }} />
                </div>
                <ul className="perf-legend">
                  <li><span style={{ background: "#f2a900" }} />{tr("En attente")} <strong>{waiting}</strong></li>
                  <li><span style={{ background: "#2f80ed" }} />{tr("En cours")} <strong>{running}</strong></li>
                  <li><span style={{ background: "#0b5d3b" }} />{tr("Livrés")} <strong>{done}</strong></li>
                  <li><span style={{ background: "#c0c8c3" }} />{tr("Refusées ou annulées")} <strong>{lost}</strong></li>
                </ul>
              </section>
            )}
            {received === 0 && <div className="notice">{tr("Les chiffres apparaîtront dès que vous recevrez des demandes de colis.")}</div>}
          </>
        )}
      </main>
    </>
  );
}
