"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { dateFr, money } from "@/lib/format";
import { tripPhotoUrl, withPhotos } from "@/lib/trips";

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
  trip_photos: { path: string }[] | null;
  profiles: { full_name: string; verification: string; rating_avg: number | null; deliveries_count: number } | null;
};

export default function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [docPrice, setDocPrice] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await withPhotos((ph) =>
        supabase()
          .from("trips")
          .select(`id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, pickup_notes, traveler_id${ph ? ", trip_photos(path)" : ""}, profiles!traveler_id(full_name, verification, rating_avg, deliveries_count)`)
          .eq("id", id)
          .single()
      );
      if (error) setError(error.message);
      else {
        setTrip(data as unknown as Trip);
        // Tarif document (script 023) : lecture à part, sans bloquer la page s'il n'est pas installé.
        const d = await supabase().from("trips").select("doc_price").eq("id", id).maybeSingle();
        if (!d.error) setDocPrice((d.data as { doc_price: number | null } | null)?.doc_price ?? null);
      }
    })();
  }, [id]);

  if (!trip) return <main>{error ? <div className="error">{error}</div> : "Chargement…"}</main>;

  return (
    <main className="stack">
      <Link href="/trajets" className="back">← Retour aux résultats</Link>
      <h1>{trip.from_city} → {trip.to_city}</h1>

      {trip.trip_photos && trip.trip_photos.length > 0 && (
        <div className="post-photos" data-n={Math.min(trip.trip_photos.length, 4)}>
          {trip.trip_photos.map((ph, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={ph.path} src={tripPhotoUrl(ph.path)} alt={`Photo ${i + 1} de l'annonce`} />
          ))}
        </div>
      )}

      <section className="card stack">
        <div className="row">
          <Link href={`/profil/${trip.traveler_id}`} className="inline-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}><strong>{trip.profiles?.full_name}</strong></Link>
          {trip.profiles?.verification === "approved" && <span className="badge">Identité vérifiée</span>}
        </div>
        <span className="muted">
          {trip.profiles?.rating_avg ? `${trip.profiles.rating_avg} sur 5 · ${trip.profiles.deliveries_count} avis` : "Nouveau voyageur"}
        </span>
        <div className="row"><span className="muted">Date du vol</span><strong>{dateFr(trip.flight_date)}</strong></div>
        <div className="row"><span className="muted">Kilos disponibles</span><strong>{trip.kg_left} kg</strong></div>
        <div className="row"><span className="muted">Prix au kilo</span><span className="price">{money(trip.price_per_kg, trip.currency)}</span></div>
        {docPrice ? <div className="row"><span className="muted">Document administratif (prix fixe)</span><span className="price">{money(docPrice, trip.currency)}</span></div> : null}
        {trip.pickup_notes && <div className="row"><span className="muted">Remise</span><span>{trip.pickup_notes}</span></div>}
      </section>

      <div className="notice">
        Le voyageur peut ouvrir et contrôler votre colis avant de l'accepter. Les objets interdits (armes, stupéfiants,
        médicaments soumis à ordonnance, espèces, produits contrefaits) sont refusés.
      </div>

      {trip.kg_left > 0 ? (
        <Link href={`/envoyer?trip=${trip.id}`} className="btn">Envoyer un colis avec ce GP</Link>
      ) : (
        <div className="notice">Ce voyageur n&apos;a plus de kilos disponibles.</div>
      )}
      <span className="muted">Vous décrirez votre colis et le destinataire à l&apos;étape suivante. Le paiement en ligne sera ajouté dans une prochaine version.</span>
    </main>
  );
}
