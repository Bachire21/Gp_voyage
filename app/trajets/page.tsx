"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { dateFr, money } from "@/lib/format";

type TripRow = {
  id: string;
  from_city: string;
  to_city: string;
  flight_date: string;
  kg_left: number;
  price_per_kg: number;
  currency: string;
  profiles: { full_name: string; verification: string; rating_avg: number | null; deliveries_count: number } | null;
};

function Results() {
  const params = useSearchParams();
  const sens = params.get("sens") ?? "Dakar-Casablanca";
  const date = params.get("date");
  const kg = params.get("kg");
  const mode = params.get("mode");
  const [from, to] = sens.split("-");
  const [trips, setTrips] = useState<TripRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      let q = supabase()
        .from("trips")
        .select("id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, profiles(full_name, verification, rating_avg, deliveries_count)")
        .eq("status", "open")
        .eq("from_city", from)
        .eq("to_city", to)
        .gte("flight_date", date ?? new Date().toISOString().slice(0, 10))
        .order("flight_date");
      if (kg) q = q.gte("kg_left", Number(kg));
      const { data, error } = await q;
      if (error) setError(error.message);
      else setTrips((data as unknown as TripRow[]) ?? []);
    })();
  }, [from, to, date, kg]);

  return (
    <main className="stack">
      <h1>Trouver un GP</h1>
      {mode === "envoi" && <div className="ok">Choisissez un voyageur pour lui envoyer votre demande de colis.</div>}

      <form method="get" className="card filters" key={params.toString()}>
        {mode && <input type="hidden" name="mode" value={mode} />}
        <label className="field full">
          Sens du trajet
          <select name="sens" defaultValue={sens}>
            <option value="Dakar-Casablanca">Dakar → Casablanca</option>
            <option value="Casablanca-Dakar">Casablanca → Dakar</option>
          </select>
        </label>
        <label className="field">
          À partir du
          <input type="date" name="date" defaultValue={date ?? ""} />
        </label>
        <label className="field">
          Poids (kg)
          <input type="number" name="kg" min="1" step="0.5" placeholder="Ex. 8" defaultValue={kg ?? ""} />
        </label>
        <button className="btn full" type="submit">Rechercher</button>
      </form>

      <div>
        <h2>{from} → {to}</h2>
        <span className="muted">{trips ? `${trips.length} voyageur(s) disponible(s)` : "Chargement…"}</span>
      </div>
      {error && <div className="error">{error}</div>}
      {trips?.length === 0 && <div className="notice">Aucun voyageur pour ces critères. Essayez une autre date ou publiez une demande plus tard.</div>}
      {trips?.map((t) => (
        <Link key={t.id} href={`/trajets/${t.id}`} className="card stack">
          <div className="row">
            <strong>{t.profiles?.full_name ?? "Voyageur"}</strong>
            {t.profiles?.verification === "approved" && <span className="badge">Identité vérifiée</span>}
          </div>
          <span className="muted">
            {t.profiles?.rating_avg ? `${t.profiles.rating_avg} sur 5 · ${t.profiles.deliveries_count} avis` : "Nouveau voyageur"}
          </span>
          <div className="row">
            <span>{dateFr(t.flight_date)}</span>
            <span className="muted">{t.kg_left} kg disponibles</span>
          </div>
          <div className="row">
            <span className="muted">Prix au kilo</span>
            <span className="price">{money(t.price_per_kg, t.currency)}</span>
          </div>
        </Link>
      ))}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main>Chargement…</main>}>
      <Results />
    </Suspense>
  );
}
