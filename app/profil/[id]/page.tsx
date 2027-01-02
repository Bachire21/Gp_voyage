"use client";

import { loc } from "@/lib/i18n";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BadgeCheck, CalendarDays, MapPin, Plane, Share2, ShieldCheck, Star } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import Avatar from "@/components/Avatar";
import TripCard from "@/components/TripCard";
import { withPhotos, type TripRow } from "@/lib/trips";

type Pub = {
  id: string; full_name: string; avatar_path: string | null; avatar_url: string | null; bio: string | null;
  member_since: string | null; city: string | null; country: string | null;
  rating_avg: number | null; reviews_count: number; account_type: string; verification: string;
};
type Review = { id: string; rating: number; comment: string | null; created_at: string; author: { full_name: string } | null };
const PAGE = 5;
const when = (iso: string) => new Date(iso).toLocaleDateString(loc(), { day: "numeric", month: "long", year: "numeric" });

function Stars({ n }: { n: number }) {
  return <span className="stars-row" aria-label={`${n} sur 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={15} aria-hidden="true" fill={i <= n ? "currentColor" : "none"} />)}</span>;
}

// Profil public : seules les informations que la personne a autorisées sont renvoyées par le serveur.
// Tous les chiffres viennent de la base (avis, annonces ouvertes) ; rien n'est inventé.
export default function ProfilPublic() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuthGate();
  const [p, setP] = useState<Pub | null | "none">(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [moreReviews, setMoreReviews] = useState(false);
  const [dist, setDist] = useState<number[] | null>(null);
  const [trips, setTrips] = useState<TripRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const loadReviews = useCallback(async (offset: number) => {
    const rev = await supabase()
      .from("reviews")
      .select("id, rating, comment, created_at, author:profiles!author_id(full_name)")
      .eq("target_id", id)
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE - 1);
    if (rev.error) return;
    const rows = (rev.data as unknown as Review[]) ?? [];
    setReviews((x) => (offset === 0 ? rows : [...x, ...rows]));
    setMoreReviews(rows.length === PAGE);
  }, [id]);

  useEffect(() => {
    (async () => {
      const sb = supabase();
      const { data, error } = await sb.rpc("public_profile", { p_id: id });
      if (error) { setFailed(true); return; }
      const row = (data as Pub[] | null)?.[0];
      setP(row ?? "none");
      if (!row) return;
      loadReviews(0);
      sb.from("reviews").select("rating").eq("target_id", id).limit(500).then((r: { error: unknown; data: unknown }) => {
        if (r.error || !Array.isArray(r.data)) return;
        const d = [0, 0, 0, 0, 0];
        for (const x of r.data as { rating: number }[]) if (x.rating >= 1 && x.rating <= 5) d[x.rating - 1]++;
        setDist(d);
      });
      if (row.account_type === "gp") {
        const t = await withPhotos((ph) =>
          sb.from("trips")
            .select(`id, from_city, to_city, flight_date, kg_left, price_per_kg, currency${ph ? ", trip_photos(path)" : ""}, profiles!traveler_id(full_name, verification, rating_avg, deliveries_count)`)
            .eq("traveler_id", id).eq("status", "open").gte("flight_date", new Date().toISOString().slice(0, 10)).order("flight_date").limit(5)
        );
        setTrips(t.error || !Array.isArray(t.data) ? [] : (t.data as unknown as TripRow[]));
      }
    })();
  }, [id, loadReviews]);

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) { await navigator.share({ title: p && p !== "none" ? `${p.full_name} sur SAMA-GP` : "SAMA-GP", url }); return; }
      await navigator.clipboard.writeText(url);
      setNote("Lien du profil copié.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("Impossible de partager. Copiez l'adresse de la page.");
    }
  }

  if (failed) return <main><div className="error" role="alert">Impossible de charger ce profil pour le moment.</div></main>;
  if (p === null) return <main className="muted">Chargement…</main>;
  if (p === "none") return <main className="stack"><h1>Profil introuvable</h1><Link href="/" className="btn">Retour à l&apos;accueil</Link></main>;

  const isGp = p.account_type === "gp";
  const verifiedGp = isGp && p.verification === "approved";
  const mine = user?.id === p.id;
  const total = p.reviews_count;
  const avg = p.rating_avg ? Number(p.rating_avg) : null;

  return (
    <main className="stack pp">
      <section className="card pp-hero">
        <div className="pp-cover" aria-hidden="true">
          {isGp && <>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/cover-default.jpg" alt="" /></>}
        </div>
        <div className="pp-avatar"><Avatar path={p.avatar_path} external={p.avatar_url} size={104} name={p.full_name} /></div>
        <div className="pp-id">
          <h1 className="profile-name">{p.full_name} {verifiedGp && <BadgeCheck size={22} className="verified" aria-label="GP vérifié" />}</h1>
          <div className="pp-badges">
            {verifiedGp && <span className="badge"><ShieldCheck size={14} aria-hidden="true" /> Identité contrôlée par SAMA-GP</span>}
            {isGp && !verifiedGp && <span className="badge-soft">Voyageur GP</span>}
            {!isGp && <span className="badge client-badge">Client</span>}
          </div>
          {p.bio && <p className="profile-bio">{p.bio}</p>}
          <ul className="profile-facts">
            {(p.city || p.country) && <li><MapPin size={18} aria-hidden="true" />{[p.city, p.country].filter(Boolean).join(", ")}</li>}
            {p.member_since && <li><CalendarDays size={18} aria-hidden="true" />Membre depuis {new Date(p.member_since).toLocaleDateString(loc(), { month: "long", year: "numeric" })}</li>}
          </ul>
          <div className="pp-actions">
            {mine && <Link href="/profil/modifier" className="btn">Modifier mon profil</Link>}
            {isGp && !mine && trips && trips.length > 0 && <a href="#annonces" className="btn"><Plane size={18} aria-hidden="true" />&nbsp;Voir ses annonces</a>}
            <button type="button" className="btn secondary" onClick={share}><Share2 size={18} aria-hidden="true" />&nbsp;Partager</button>
          </div>
          {note && <div className="ok" role="status">{note}</div>}
        </div>
      </section>

      <section className="stats" aria-label="Chiffres">
        <div className="card stat"><strong>{avg ? avg.toFixed(1) : "–"}</strong><span className="muted">Note sur 5</span></div>
        <div className="card stat"><strong>{total}</strong><span className="muted">{total > 1 ? "Avis reçus" : "Avis reçu"}</span></div>
        {isGp && <div className="card stat"><strong>{trips === null ? "–" : trips.length}</strong><span className="muted">{trips && trips.length > 1 ? "Annonces ouvertes" : "Annonce ouverte"}</span></div>}
      </section>

      {isGp && (
        <section className="stack" id="annonces" aria-label="Annonces à venir">
          <h2>Annonces à venir</h2>
          {trips === null && <span className="muted">Chargement…</span>}
          {trips?.length === 0 && <div className="notice">{mine ? "Vous n'avez aucune annonce ouverte." : "Ce voyageur n'a aucune annonce ouverte pour le moment."}</div>}
          {trips?.map((t) => <TripCard key={t.id} trip={t} />)}
        </section>
      )}

      <section className="stack" aria-label="Avis">
        <h2>Avis reçus</h2>
        {total === 0 && <div className="notice">Aucun avis pour le moment. Les avis apparaissent après une livraison.</div>}
        {total > 0 && avg && (
          <div className="card pp-rating">
            <div className="pp-score"><strong>{avg.toFixed(1)}</strong><Stars n={Math.round(avg)} /><span className="muted">{total} avis</span></div>
            {dist && (
              <div className="pp-bars" aria-label="Répartition des notes">
                {[5, 4, 3, 2, 1].map((n) => {
                  const sum = dist.reduce((a, b) => a + b, 0) || 1;
                  return <div key={n} className="pp-bar"><span>{n}</span><span className="pp-track"><span style={{ width: `${(dist[n - 1] / sum) * 100}%` }} /></span><span className="muted">{dist[n - 1]}</span></div>;
                })}
              </div>
            )}
          </div>
        )}
        {reviews.map((r) => (
          <article key={r.id} className="card stack pp-review">
            <div className="row">
              <span className="pp-who"><span className="pp-init" aria-hidden="true">{(r.author?.full_name ?? "U").trim().charAt(0).toUpperCase()}</span><span><strong>{r.author?.full_name ?? "Utilisateur"}</strong><small className="muted">{when(r.created_at)}</small></span></span>
              <Stars n={r.rating} />
            </div>
            {r.comment ? <span>{r.comment}</span> : <span className="muted">Note sans commentaire.</span>}
          </article>
        ))}
        {moreReviews && <button type="button" className="btn secondary" onClick={() => loadReviews(reviews.length)}>Voir plus d&apos;avis</button>}
      </section>
    </main>
  );
}
