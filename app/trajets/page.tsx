"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DIRECTIONS, TripRow, searchTrips } from "@/lib/trips";
import TripCard from "@/components/TripCard";

function Results() {
  const params = useSearchParams();
  const sens = params.get("sens") ?? DIRECTIONS[0].value;
  const date = params.get("date");
  const kg = params.get("kg");
  const [from, to] = sens.split("-");
  const [trips, setTrips] = useState<TripRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTrips(null);
    searchTrips({ from, to, date, kg: kg ? Number(kg) : null })
      .then(setTrips)
      .catch((e: Error) => setError(e.message));
  }, [from, to, date, kg]);

  return (
    <main className="stack">
      <h1>Trouver un GP</h1>

      <form method="get" className="card filters" key={params.toString()}>
        <label className="field full">
          Sens du trajet
          <select name="sens" defaultValue={sens}>
            {DIRECTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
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
      {trips?.length === 0 && <div className="notice">Aucun voyageur pour ces critères. Essayez une autre date.</div>}
      {trips?.map((t) => <TripCard key={t.id} trip={t} />)}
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
