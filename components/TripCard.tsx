import Link from "next/link";
import { dateFr, money } from "@/lib/format";
import type { TripRow } from "@/lib/trips";

function Body({ t }: { t: TripRow }) {
  return (
    <>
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
