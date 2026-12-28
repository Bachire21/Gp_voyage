import Link from "next/link";
import { dateFr, money } from "@/lib/format";
import { tripPhotoUrl, type TripRow } from "@/lib/trips";

function Body({ t }: { t: TripRow }) {
  return (
    <>
      {t.trip_photos?.[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="trip-cover" src={tripPhotoUrl(t.trip_photos[0].path)} alt={`Photo de l'annonce ${t.from_city} → ${t.to_city}`} loading="lazy" />
      )}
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
      {t.doc_price ? (
        <div className="row">
          <span className="muted">Document administratif</span>
          <span className="price">{money(t.doc_price, t.currency)} / doc.</span>
        </div>
      ) : null}
    </>
  );
}

// Carte d'un voyageur : lien vers sa fiche (recherche) ou choix direct (envoi d'un colis).
export default function TripCard({ trip, href, onSelect }: { trip: TripRow; href?: string; onSelect?: () => void }) {
  if (onSelect)
    return (
      <button type="button" className="card stack pick" onClick={onSelect}>
        <Body t={trip} />
      </button>
    );
  return (
    <Link href={href ?? `/trajets/${trip.id}`} className="card stack">
      <Body t={trip} />
    </Link>
  );
}
