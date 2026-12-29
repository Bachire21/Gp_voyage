"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { dateFr, money } from "@/lib/format";
import { tripPhotoUrl, withPhotos } from "@/lib/trips";
import { ArrowLeft, BadgeCheck, CalendarDays, FileText, MapPin, Scale, Star } from "lucide-react";
import Avatar from "@/components/Avatar";
import { tr } from "@/lib/i18n";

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
  profiles: { full_name: string; verification: string; avatar_path: string | null; avatar_url: string | null; rating_avg: number | null; deliveries_count: number } | null;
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
          .select(`id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, pickup_notes, traveler_id${ph ? ", trip_photos(path)" : ""}, profiles!traveler_id(full_name, verification, avatar_path, avatar_url, rating_avg, deliveries_count)`)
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

  if (!trip) return <main>{error ? <div className="error">{error}</div> : tr("Chargement…")}</main>;

  const p = trip.profiles;
  return (
    <main className="stack">
      <Link href="/trajets" className="back"><ArrowLeft size={20} aria-hidden="true" /> {tr("Retour aux résultats")}</Link>

      <section className="fiche-hero">
        <span className="fiche-route"><MapPin size={18} aria-hidden="true" /> {trip.from_city} <span aria-hidden="true">→</span> {trip.to_city}</span>
        <span className="fiche-date"><CalendarDays size={16} aria-hidden="true" /> {dateFr(trip.flight_date)}</span>
      </section>

      {trip.trip_photos && trip.trip_photos.length > 0 && (
        <div className="post-photos" data-n={Math.min(trip.trip_photos.length, 4)}>
          {trip.trip_photos.map((ph, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={ph.path} src={tripPhotoUrl(ph.path)} alt={`Photo ${i + 1} de l'annonce`} />
          ))}
        </div>
      )}

      <Link href={`/profil/${trip.traveler_id}`} className="card fiche-gp">
        <Avatar path={p?.avatar_path} external={p?.avatar_url} size={56} name={p?.full_name} />
        <span className="fiche-gp-body">
          <strong>{p?.full_name ?? tr("Voyageur")}{p?.verification === "approved" && <BadgeCheck size={17} className="verified" aria-label={tr("Identité vérifiée")} />}</strong>
          <span className="muted">
            {p?.rating_avg ? <><Star size={13} fill="#f2a900" color="#f2a900" aria-hidden="true" /> {p.rating_avg} · {p.deliveries_count} {tr("avis")}</> : tr("Nouveau voyageur")}
          </span>
          <span className="inline-link">{tr("Voir le profil")}</span>
        </span>
      </Link>

      <section className="fiche-grid">
        <div><Scale size={20} aria-hidden="true" /><strong>{trip.kg_left} kg</strong><span className="muted">{tr("disponibles")}</span></div>
        <div><span className="fiche-ico-txt" aria-hidden="true">{trip.currency === "MAD" ? "DH" : "F"}</span><strong>{money(trip.price_per_kg, trip.currency)}</strong><span className="muted">{tr("par kilo")}</span></div>
        {docPrice ? <div><FileText size={20} aria-hidden="true" /><strong>{money(docPrice, trip.currency)}</strong><span className="muted">{tr("par document")}</span></div> : null}
      </section>

      {trip.pickup_notes && <section className="card stack"><strong>{tr("Remise du colis")}</strong><span>{trip.pickup_notes}</span></section>}

      <div className="notice">
        {tr("Le voyageur peut ouvrir et contrôler votre colis avant de l'accepter. Les objets interdits (armes, stupéfiants, médicaments soumis à ordonnance, espèces, produits contrefaits) sont refusés.")}
      </div>

      {trip.kg_left > 0 ? (
        <Link href={`/envoyer?trip=${trip.id}`} className="btn">{tr("Envoyer un colis avec ce GP")}</Link>
      ) : (
        <div className="notice">{tr("Ce voyageur n'a plus de kilos disponibles.")}</div>
      )}
      <span className="muted">{tr("Vous décrivez votre colis, le voyageur répond sous 48 h. Le destinataire et la remise se précisent après son acceptation. SAMA-GP n'encaisse aucun paiement : le règlement se fait directement avec le voyageur.")}</span>
    </main>
  );
}
