"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Package, Truck } from "lucide-react";
import PageBar from "@/components/PageBar";
import { supabase } from "@/lib/supabase";
import { expireStaleRequests, parcelTypeLabel, sizeLabel } from "@/lib/requests";
import EmptyState from "@/components/EmptyState";
import { tr, loc } from "@/lib/i18n";
import { STATUS_LABEL, money } from "@/lib/format";

type Req = {
  id: string;
  status: string;
  weight_kg: number;
  parcel_type: string | null;
  quantity: number | null;
  transport_price: number | null;
  service_fee: number | null;
  currency: string | null;
  sender_id: string;
  from_city: string;
  to_city: string;
  mode: string;
  created_at: string;
  trips: { flight_date: string; traveler_id: string } | null;
};

type MyTrip = { id: string; from_city: string; to_city: string; flight_date: string; kg_left: number; status: string };

// Regroupement des statuts en trois familles lisibles (le statut précis reste affiché dans le détail).
const WAITING = ["pending", "awaiting_gp", "proposals_received", "accepted", "paid"];
const MOVING = ["handed_over", "picked_up", "in_transit", "arrived"];
const DONE = ["delivered", "closed"];
type Kind = "wait" | "move" | "done" | "other";
const kindOf = (s: string): Kind => (WAITING.includes(s) ? "wait" : MOVING.includes(s) ? "move" : DONE.includes(s) ? "done" : "other");
const shortDate = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" });
const KIND_LABEL: Record<Kind, string> = { wait: "En attente", move: "En cours", done: "Livré", other: "Autre" };
type Filter = "all" | Kind;

export default function MesColis() {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const [trips, setTrips] = useState<MyTrip[]>([]);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase().auth.getUser();
      if (!u.user) {
        router.push("/connexion");
        return;
      }
      setUid(u.user.id);
      await expireStaleRequests(); // annule les demandes restées 48 h sans réponse
      const { data, error } = await supabase()
        .from("shipment_requests")
        .select("id, status, weight_kg, parcel_type, quantity, transport_price, service_fee, currency, sender_id, from_city, to_city, mode, created_at, trips(flight_date, traveler_id)")
        .order("created_at", { ascending: false });
      if (error) setFailed(true);
      else setReqs(Array.isArray(data) ? (data as unknown as Req[]) : []);
      const { data: t } = await supabase()
        .from("trips")
        .select("id, from_city, to_city, flight_date, kg_left, status")
        .eq("traveler_id", u.user.id)
        .order("flight_date", { ascending: false });
      setTrips(Array.isArray(t) ? (t as MyTrip[]) : []);
    })();
  }, [router]);

  const shown = useMemo(() => (reqs ?? []).filter((r) => filter === "all" || kindOf(r.status) === filter), [reqs, filter]);
  const tracked = useMemo(() => (reqs ?? []).find((r) => kindOf(r.status) === "move"), [reqs]);

  if (failed) return <><PageBar title="Mes colis" Icon={Package} back="/" /><main><div className="error" role="alert">Impossible de charger vos colis pour le moment.</div></main></>;
  if (!reqs || !uid) return <><PageBar title="Mes colis" Icon={Package} back="/" /><main className="muted">Chargement…</main></>;

  const count = (k: Filter) => (k === "all" ? reqs.length : reqs.filter((r) => kindOf(r.status) === k).length);
  const FILTERS: [Filter, string][] = [["all", "Tous"], ["wait", "En attente"], ["move", "En cours"], ["done", "Livrés"]];

  return (
    <>
      <PageBar title={tr("Mes colis")} Icon={Package} back="/" />
      <main className="stack">
        <div className="chips" role="group" aria-label="Filtrer les colis">
          {FILTERS.map(([k, l]) => (
            <button key={k} type="button" className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{tr(l)}{count(k) > 0 ? ` (${count(k)})` : ""}</button>
          ))}
        </div>

        {reqs.length === 0 && <EmptyState Icon={Package} title={tr("Aucun colis pour le moment")} text={tr("Envoyez votre premier colis : choisissez un voyageur GP, il vous répond sous 48 h.")} href="/envoyer" action={tr("Envoyer un colis")} />}
        {reqs.length > 0 && shown.length === 0 && <div className="notice">{tr("Aucun colis dans cette catégorie.")}</div>}
        {reqs.length > 0 && <Link href="/envoyer" className="btn secondary">{tr("+ Nouveau colis")}</Link>}

        {shown.map((r) => {
          const k = kindOf(r.status);
          const mine = r.sender_id === uid;
          return (
            <Link key={r.id} href={`/mes-colis/${r.id}`} className="card parcel">
              <span className="parcel-ico" data-k={k} aria-hidden="true">
                <Package size={34} />
                {k === "done" && <span className="parcel-ok"><Check size={14} strokeWidth={3} /></span>}
              </span>
              <span className="parcel-body">
                <span className={`pill pill-${k}`}>{tr(KIND_LABEL[k])}</span>
                <strong>{parcelTypeLabel(r.parcel_type)} · {r.from_city} → {r.to_city}</strong>
                <span className="muted">{sizeLabel(r)} · #GPV-{r.id.slice(0, 8).toUpperCase()}</span>
                <span className="muted">
                  {k === "done" ? `Livré · vol du ${r.trips ? shortDate(r.trips.flight_date) : "—"}` : k === "move" && r.trips ? `Arrivée prévue : ${shortDate(r.trips.flight_date)}` : `Soumis le ${shortDate(r.created_at)}`}
                </span>
                <span className="muted">
                  {STATUS_LABEL[r.status] ?? r.status}{!mine ? (r.trips?.traveler_id === uid ? " · Je transporte" : " · J'ai proposé") : ""}
                  {r.transport_price !== null && r.currency ? ` · ${money(Number(r.transport_price) + Number(r.service_fee), r.currency)}` : ""}
                </span>
              </span>
              <ChevronRight size={20} aria-hidden="true" className="menu-chev" />
            </Link>
          );
        })}

        {tracked && (
          <Link href={`/mes-colis/${tracked.id}`} className="track-card">
            <Truck size={30} aria-hidden="true" />
            <span><strong>{tr("Suivre votre colis")}</strong><small>Colis #GPV-{tracked.id.slice(0, 8).toUpperCase()} · {STATUS_LABEL[tracked.status] ?? tracked.status}</small></span>
            <ChevronRight size={20} aria-hidden="true" />
          </Link>
        )}

        {trips.length > 0 && (
          <>
            <h2>Mes trajets publiés</h2>
            {trips.map((t) => (
              <div key={t.id} className="card">
                <div className="row">
                  <strong>{t.from_city} → {t.to_city}</strong>
                  <span className="muted">{t.kg_left} kg restants</span>
                </div>
                <span className="muted">{shortDate(t.flight_date)}</span>
              </div>
            ))}
          </>
        )}
      </main>
    </>
  );
}
