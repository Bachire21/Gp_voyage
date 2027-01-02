import Link from "next/link";
import { ArrowRight, BadgeCheck, FileText, Star, Truck } from "lucide-react";
import Avatar from "@/components/Avatar";
import { money } from "@/lib/format";
import { tr, loc } from "@/lib/i18n";
import { tripPhotoUrl } from "@/lib/trips";

export type ResultTrip = {
  id: string;
  traveler_id: string;
  from_city: string;
  to_city: string;
  flight_date: string;
  kg_left: number;
  price_per_kg: number;
  doc_price?: number | null;
  currency: string;
  trip_photos?: { path: string }[] | null;
  profiles: { full_name: string; verification: string; avatar_path: string | null; avatar_url: string | null; rating_avg: number | null; deliveries_count: number } | null;
};

// Carte d'un résultat de recherche : GP, note, trajet, date, photo et prix réels.
export default function TripResult({ trip: t }: { trip: ResultTrip }) {
  const p = t.profiles;
  const photo = t.trip_photos?.[0];
  return (
    <article className="card res-card">
      <Link href={`/profil/${t.traveler_id}`} className="res-avatar" aria-label={`Profil de ${p?.full_name ?? "ce voyageur"}`}>
        <Avatar path={p?.avatar_path} external={p?.avatar_url} size={52} name={p?.full_name} />
      </Link>
      <div className="res-body">
        <strong className="res-name">{p?.full_name ?? "Voyageur"}{p?.verification === "approved" && <BadgeCheck size={16} className="verified" aria-label="Identité vérifiée" />}</strong>
        <span className="muted">
          {p?.rating_avg ? <><Star size={13} fill="#f2a900" color="#f2a900" aria-hidden="true" /> {p.rating_avg} ({p.deliveries_count} avis)</> : "Nouveau voyageur"}
        </span>
        <span className="res-route">{t.from_city} → {t.to_city}</span>
        <span className="muted">{new Date(t.flight_date + "T12:00:00").toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" })}</span>
      </div>
      <div className="res-photo">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={tripPhotoUrl(photo.path)} alt="" loading="lazy" />
        ) : (
          <span aria-hidden="true"><Truck size={26} /></span>
        )}
      </div>
      {t.doc_price ? <span className="doc-chip" style={{ gridColumn: "1 / -1" }}><FileText size={14} aria-hidden="true" /> {tr("Documents")} : {money(t.doc_price, t.currency)} / doc.</span> : null}
      <div className="res-foot">
        <span><strong className="price">{money(t.price_per_kg, t.currency)}/kg</strong> <span className="muted">· {t.kg_left} kg</span></span>
        <Link href={`/trajets/${t.id}`} className="res-more">Voir détails <ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </article>
  );
}
