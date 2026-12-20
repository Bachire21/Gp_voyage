"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { STATUS_LABEL, dateFr, money } from "@/lib/format";

type Req = {
  id: string;
  status: string;
  weight_kg: number;
  transport_price: number | null;
  service_fee: number | null;
  currency: string | null;
  sender_id: string;
  from_city: string;
  to_city: string;
  mode: string;
  trips: { flight_date: string; traveler_id: string } | null;
};

type MyTrip = { id: string; from_city: string; to_city: string; flight_date: string; kg_left: number; status: string };

export default function MesColis() {
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const [trips, setTrips] = useState<MyTrip[]>([]);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase().auth.getUser();
      if (!u.user) {
        router.push("/connexion");
        return;
      }
      setUid(u.user.id);
      const { data } = await supabase()
        .from("shipment_requests")
        .select("id, status, weight_kg, transport_price, service_fee, currency, sender_id, from_city, to_city, mode, trips(flight_date, traveler_id)")
        .order("created_at", { ascending: false });
      setReqs((data as unknown as Req[]) ?? []);
      const { data: t } = await supabase()
        .from("trips")
        .select("id, from_city, to_city, flight_date, kg_left, status")
        .eq("traveler_id", u.user.id)
        .order("flight_date", { ascending: false });
      setTrips((t as MyTrip[]) ?? []);
    })();
  }, [router]);

  if (!reqs || !uid) return <main>Chargement…</main>;

  return (
    <main className="stack">
      <h1>Mes colis</h1>

      {trips.length > 0 && (
        <>
          <h2>Mes trajets publiés</h2>
          {trips.map((t) => (
            <div key={t.id} className="card">
              <div className="row">
                <strong>{t.from_city} → {t.to_city}</strong>
                <span className="muted">{t.kg_left} kg restants</span>
              </div>
              <span className="muted">{dateFr(t.flight_date)}</span>
            </div>
          ))}
        </>
      )}

      <h2>Mes demandes</h2>
      {reqs.length === 0 && <div className="notice">Aucune demande pour le moment.</div>}
      {reqs.map((r) => (
        <Link key={r.id} href={`/mes-colis/${r.id}`} className="card stack">
          <div className="row">
            <strong>{r.from_city} → {r.to_city}</strong>
            <span className="badge">{r.sender_id === uid ? (r.mode === "open" && !r.trips ? "Demande ouverte" : "J'envoie") : r.trips?.traveler_id === uid ? "Je transporte" : "J'ai proposé"}</span>
          </div>
          <span className="muted">{r.trips ? dateFr(r.trips.flight_date) : "Date selon le GP choisi"} · {r.weight_kg} kg</span>
          <div className="row">
            <span>{STATUS_LABEL[r.status] ?? r.status}</span>
            <strong>{r.transport_price !== null && r.currency ? money(Number(r.transport_price) + Number(r.service_fee), r.currency) : "Prix à définir"}</strong>
          </div>
        </Link>
      ))}
    </main>
  );
}
