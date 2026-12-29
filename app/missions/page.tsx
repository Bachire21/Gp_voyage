"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Package } from "lucide-react";
import PageBar from "@/components/PageBar";
import { useAuthGate } from "@/components/AuthGate";
import { supabase } from "@/lib/supabase";
import { STATUS_LABEL, dateFr, money } from "@/lib/format";
import { expireStaleRequests, parcelTypeLabel, sizeLabel } from "@/lib/requests";

type Mission = {
  id: string;
  status: string;
  weight_kg: number;
  quantity?: number | null;
  parcel_type: string | null;
  transport_price: number;
  currency: string;
  created_at: string;
  sender: { full_name: string } | null;
  trips: { id: string; from_city: string; to_city: string; flight_date: string; kg_left: number; traveler_id: string };
};
type OpenReq = {
  id: string;
  status: string;
  weight_kg: number;
  quantity?: number | null;
  parcel_type: string | null;
  from_city: string;
  to_city: string;
  desired_date: string | null;
  sender: { full_name: string } | null;
  proposals: { traveler_id: string; status: string }[];
};
type MyTrip = { id: string; from_city: string; to_city: string; flight_date: string; kg_total: number; kg_left: number; status: string };

const TABS = [
  { key: "todo", label: "À traiter", statuses: ["pending"] },
  { key: "open", label: "Ouvertes", statuses: ["awaiting_gp", "proposals_received"] },
  { key: "active", label: "En cours", statuses: ["accepted", "paid", "handed_over", "picked_up", "in_transit", "arrived", "disputed"] },
  { key: "done", label: "Terminées", statuses: ["delivered", "closed", "refused", "cancelled"] },
] as const;
const TRIP_LABEL: Record<string, string> = { open: "Ouvert", closed: "Complet ou fermé", cancelled: "Annulé" };

// Espace Travailleur GP : les demandes reçues sur MES trajets, à traiter, en cours et terminées.
export default function Missions() {
  const router = useRouter();
  const { user, ready } = useAuthGate();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("todo");
  const [missions, setMissions] = useState<Mission[] | null>(null);
  const [trips, setTrips] = useState<MyTrip[]>([]);
  const [opens, setOpens] = useState<OpenReq[]>([]);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [info, setInfo] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  const uid = user?.id;
  const load = useCallback(async () => {
    if (!uid) return;
    const sb = supabase();
    await expireStaleRequests(); // annule les demandes restées 48 h sans réponse
    const [m, t, o] = await Promise.all([
      sb
        .from("shipment_requests")
        .select("id, status, weight_kg, parcel_type, quantity, transport_price, currency, created_at, sender:profiles!sender_id(full_name), trips!inner(id, from_city, to_city, flight_date, kg_left, traveler_id)")
        .eq("trips.traveler_id", uid)
        .order("created_at", { ascending: false }),
      sb.from("trips").select("id, from_city, to_city, flight_date, kg_total, kg_left, status").eq("traveler_id", uid).order("flight_date", { ascending: false }),
      // Demandes ouvertes : la base ne renvoie que celles compatibles avec mes trajets (sens, date, kilos).
      sb
        .from("shipment_requests")
        .select("id, status, weight_kg, parcel_type, quantity, from_city, to_city, desired_date, sender:profiles!sender_id(full_name), proposals(traveler_id, status)")
        .eq("mode", "open")
        .in("status", ["awaiting_gp", "proposals_received"])
        .neq("sender_id", uid)
        .order("created_at", { ascending: false }),
    ]);
    if (m.error || t.error || o.error) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setMissions((m.data as unknown as Mission[]) ?? []);
    setTrips((t.data as MyTrip[]) ?? []);
    setOpens((o.data as unknown as OpenReq[]) ?? []);
  }, [uid]);

  useEffect(() => {
    if (!ready) return;
    if (!uid) {
      router.replace("/connexion");
      return;
    }
    load();
  }, [ready, uid, router, load]);

  async function respond(id: string, accept: boolean) {
    setBusyId(id);
    setInfo(null);
    const { error } = await supabase().rpc("respond_request", { p_request: id, p_accept: accept });
    setBusyId(null);
    if (error) setInfo({ type: "error", text: error.message });
    else setInfo({ type: "ok", text: accept ? "Demande acceptée. Le client est prévenu." : "Demande refusée. Le client est prévenu." });
    load();
  }

  if (!ready || !user) return <><PageBar title="Mes colis" Icon={Package} back="/gp" /><main className="muted">Chargement…</main></>;

  const counts = Object.fromEntries(TABS.map((t) => [t.key, t.key === "open" ? opens.length : missions?.filter((m) => (t.statuses as readonly string[]).includes(m.status)).length ?? 0]));
  const list = missions?.filter((m) => (TABS.find((t) => t.key === tab)!.statuses as readonly string[]).includes(m.status)) ?? [];
  const kgLeft = trips.filter((t) => t.status === "open").reduce((a, t) => a + Number(t.kg_left), 0);
  const empty = missions?.length === 0 && trips.length === 0 && opens.length === 0;

  return (
    <>
    <PageBar title="Mes colis" Icon={Package} back="/gp" />
    <main className="stack">
      {failed && <div className="error" role="alert">Impossible de charger vos missions pour le moment.</div>}
      {!failed && missions === null && <span className="muted">Chargement…</span>}

      {empty && (
        <div className="notice">
          Cet espace est réservé aux voyageurs GP. Vous n&apos;avez pas encore publié de trajet.{" "}
          <Link href="/publier" className="inline-link">Publier un trajet</Link> (un compte GP validé est nécessaire).
        </div>
      )}

      {missions && !empty && (
        <>
          <section className="stats" aria-label="Mes chiffres">
            <div className="card stat"><strong>{counts.todo}</strong><span className="muted">À traiter</span></div>
            <div className="card stat"><strong>{counts.active}</strong><span className="muted">En cours</span></div>
            <div className="card stat"><strong>{kgLeft}</strong><span className="muted">kg disponibles</span></div>
          </section>

          {info && <div className={info.type} role={info.type === "error" ? "alert" : "status"}>{info.text}</div>}

          <div className="seg" role="tablist" aria-label="Filtrer les missions">
            {TABS.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
                {t.label}{counts[t.key] > 0 ? ` (${counts[t.key]})` : ""}
              </button>
            ))}
          </div>

          {tab === "open" && (
            <>
              <span className="muted">Demandes publiées par des clients, compatibles avec vos trajets. Proposez votre tarif : le client choisit.</span>
              {opens.length === 0 && <div className="notice">Aucune demande ouverte compatible avec vos trajets pour le moment.</div>}
              {opens.map((o) => {
                const mine = o.proposals?.find((p) => p.traveler_id === uid && p.status === "pending");
                return (
                  <article key={o.id} className="card stack">
                    <Link href={`/mes-colis/${o.id}`} className="mission-link">
                      <span className="mission-main">
                        <strong>{o.from_city} → {o.to_city}</strong>
                        <span className="muted">{o.sender?.full_name ?? "Client"} · {parcelTypeLabel(o.parcel_type)} · {sizeLabel(o)}</span>
                        {o.desired_date && <span className="muted">Souhaité avant le {dateFr(o.desired_date)}</span>}
                        <span className="badge-soft">{mine ? "Proposition envoyée" : STATUS_LABEL[o.status]}</span>
                      </span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </Link>
                  </article>
                );
              })}
            </>
          )}
          {tab !== "open" && list.length === 0 && (
            <div className="notice">
              {tab === "todo" ? "Aucune demande à traiter pour le moment." : tab === "active" ? "Aucune mission en cours." : "Aucune mission terminée."}
            </div>
          )}
          {tab !== "open" && list.map((m) => {
            const tooHeavy = m.status === "pending" && Number(m.weight_kg) > Number(m.trips.kg_left);
            return (
              <article key={m.id} className="card stack">
                <Link href={`/mes-colis/${m.id}`} className="mission-link">
                  <span className="mission-main">
                    <strong>{m.trips.from_city} → {m.trips.to_city}</strong>
                    <span className="muted">{dateFr(m.trips.flight_date)}</span>
                    <span className="muted">
                      {m.sender?.full_name ?? "Client"} · {parcelTypeLabel(m.parcel_type)} · {sizeLabel(m)} · {money(m.transport_price, m.currency)}
                    </span>
                    <span className="badge-soft">{STATUS_LABEL[m.status] ?? m.status}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
                {m.status === "pending" && (
                  <>
                    {tooHeavy && <div className="notice">Il ne vous reste que {m.trips.kg_left} kg sur ce trajet : cette demande ne peut plus être acceptée.</div>}
                    <div className="row" style={{ gap: 10 }}>
                      <button className="btn" disabled={busyId === m.id || tooHeavy} onClick={() => respond(m.id, true)}>Accepter</button>
                      <button className="btn secondary" disabled={busyId === m.id} onClick={() => respond(m.id, false)}>Refuser</button>
                    </div>
                  </>
                )}
              </article>
            );
          })}

          <h2>Mes trajets</h2>
          {trips.length === 0 && <div className="notice">Vous n&apos;avez pas encore publié de trajet.</div>}
          {trips.map((t) => (
            <div key={t.id} className="card stack">
              <div className="row"><strong>{t.from_city} → {t.to_city}</strong><span className="badge-soft">{TRIP_LABEL[t.status] ?? t.status}</span></div>
              <span className="muted">{dateFr(t.flight_date)} · {t.kg_left} kg restants sur {t.kg_total}</span>
            </div>
          ))}
          <Link href="/publier" className="btn secondary">Publier un trajet</Link>
        </>
      )}
    </main>
    </>
  );
}
