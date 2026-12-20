"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { dateFr, money } from "@/lib/format";

type Trip = {
  id: string;
  from_city: string;
  to_city: string;
  flight_date: string;
  kg_left: number;
  price_per_kg: number;
  currency: string;
  pickup_notes: string | null;
  traveler_id: string;
  profiles: { full_name: string; verification: string; rating_avg: number | null; deliveries_count: number } | null;
};

export default function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [weight, setWeight] = useState("5");
  const [description, setDescription] = useState("");
  const [declared, setDeclared] = useState("50");
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase()
        .from("trips")
        .select("id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, pickup_notes, traveler_id, profiles(full_name, verification, rating_avg, deliveries_count)")
        .eq("id", id)
        .single();
      if (error) setError(error.message);
      else setTrip(data as unknown as Trip);
    })();
  }, [id]);

  if (!trip) return <main>{error ? <div className="error">{error}</div> : "Chargement…"}</main>;

  const w = Number(weight) || 0;
  const transport = Math.round(w * Number(trip.price_per_kg) * 100) / 100;
  const fee = Math.round(transport * 0.1 * 100) / 100;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { data: u } = await supabase().auth.getUser();
    if (!u.user) {
      router.push("/connexion");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase().rpc("create_request", {
      p_trip: id,
      p_weight: w,
      p_description: description,
      p_declared: Number(declared) || 0,
    });
    setBusy(false);
    if (error) setError(error.message);
    else router.push(`/mes-colis/${data}`);
  }

  return (
    <main className="stack">
      <Link href="/trajets" className="muted">← Retour aux résultats</Link>
      <h1>{trip.from_city} → {trip.to_city}</h1>

      <section className="card stack">
        <div className="row">
          <Link href={`/profil/${trip.traveler_id}`} className="inline-link"><strong>{trip.profiles?.full_name}</strong></Link>
          {trip.profiles?.verification === "approved" && <span className="badge">Identité vérifiée</span>}
        </div>
        <span className="muted">
          {trip.profiles?.rating_avg ? `${trip.profiles.rating_avg} sur 5 · ${trip.profiles.deliveries_count} avis` : "Nouveau voyageur"}
        </span>
        <div className="row"><span className="muted">Date du vol</span><strong>{dateFr(trip.flight_date)}</strong></div>
        <div className="row"><span className="muted">Kilos disponibles</span><strong>{trip.kg_left} kg</strong></div>
        <div className="row"><span className="muted">Prix au kilo</span><span className="price">{money(trip.price_per_kg, trip.currency)}</span></div>
        {trip.pickup_notes && <div className="row"><span className="muted">Remise</span><span>{trip.pickup_notes}</span></div>}
      </section>

      <div className="notice">
        Le voyageur peut ouvrir et contrôler votre colis avant de l'accepter. Les objets interdits (armes, stupéfiants,
        médicaments soumis à ordonnance, espèces, produits contrefaits) sont refusés.
      </div>

      <form className="card stack" onSubmit={send}>
        <h2>Demander à envoyer un colis</h2>
        <label className="field">
          Poids estimé (kg)
          <input type="number" min="0.5" max={trip.kg_left} step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} required />
        </label>
        <label className="field">
          Contenu du colis
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex. vêtements, produits de beauté…" required />
        </label>
        <label className="field">
          Valeur déclarée (€, maximum 150)
          <input type="number" min="0" max="150" value={declared} onChange={(e) => setDeclared(e.target.value)} required />
        </label>
        <label style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 13 }}>
          <input type="checkbox" style={{ width: 22, minHeight: 22 }} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          Mon colis ne contient aucun objet interdit.
        </label>
        <div className="stack" style={{ gap: 6, fontSize: 14 }}>
          <div className="row"><span className="muted">Transport ({w} kg × {money(trip.price_per_kg, trip.currency)})</span><span>{money(transport, trip.currency)}</span></div>
          <div className="row"><span className="muted">Frais de service GP (10 %)</span><span>{money(fee, trip.currency)}</span></div>
          <div className="row"><strong>Total</strong><span className="price">{money(transport + fee, trip.currency)}</span></div>
        </div>
        {error && <div className="error">{error}</div>}
        <button className="btn" disabled={!agree || busy || w <= 0 || w > trip.kg_left}>Envoyer la demande</button>
        <span className="muted">Le paiement en ligne sera ajouté dans une prochaine version : pour l'instant, la demande est envoyée au voyageur sans paiement.</span>
      </form>
    </main>
  );
}
