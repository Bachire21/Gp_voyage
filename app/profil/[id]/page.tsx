"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BadgeCheck, CalendarDays, MapPin, Star } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import Avatar from "@/components/Avatar";

type Pub = {
  id: string; full_name: string; avatar_path: string | null; avatar_url: string | null; bio: string | null;
  member_since: string | null; city: string | null; country: string | null;
  rating_avg: number | null; reviews_count: number; account_type: string; verification: string;
};
type Review = { id: string; rating: number; comment: string | null; created_at: string; author: { full_name: string } | null };

// Profil public : seules les informations que la personne a autorisées sont renvoyées par le serveur.
export default function ProfilPublic() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuthGate();
  const [p, setP] = useState<Pub | null | "none">(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    (async () => {
      const sb = supabase();
      const { data, error } = await sb.rpc("public_profile", { p_id: id });
      if (error) {
        setFailed(true);
        return;
      }
      const row = (data as Pub[] | null)?.[0];
      setP(row ?? "none");
      if (row) {
        const rev = await sb
          .from("reviews")
          .select("id, rating, comment, created_at, author:profiles!author_id(full_name)")
          .eq("target_id", id)
          .order("created_at", { ascending: false })
          .limit(10);
        if (!rev.error) setReviews((rev.data as unknown as Review[]) ?? []);
      }
    })();
  }, [id]);

  if (failed) return <main><div className="error" role="alert">Impossible de charger ce profil pour le moment.</div></main>;
  if (p === null) return <main className="muted">Chargement…</main>;
  if (p === "none") return <main className="stack"><h1>Profil introuvable</h1><Link href="/" className="btn">Retour à l&apos;accueil</Link></main>;

  const verifiedGp = p.account_type === "gp" && p.verification === "approved";

  return (
    <main className="stack">
      <section className="card profile-card">
        <Avatar path={p.avatar_path} external={p.avatar_url} size={96} name={p.full_name} />
        <h1 className="profile-name">
          {p.full_name} {verifiedGp && <BadgeCheck size={22} className="verified" aria-label="GP vérifié" />}
        </h1>
        {verifiedGp && <span className="badge">GP vérifié</span>}
        {p.bio && <p className="profile-bio">{p.bio}</p>}
        <ul className="profile-facts">
          {(p.city || p.country) && <li><MapPin size={18} aria-hidden="true" />{[p.city, p.country].filter(Boolean).join(", ")}</li>}
          {p.member_since && <li><CalendarDays size={18} aria-hidden="true" />Membre depuis {new Date(p.member_since).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</li>}
          <li><Star size={18} aria-hidden="true" />{p.rating_avg ? `${Number(p.rating_avg).toFixed(1)} sur 5 · ${p.reviews_count} avis` : "Aucun avis pour le moment"}</li>
        </ul>
        {user?.id === p.id && <Link href="/profil/modifier" className="btn secondary">Modifier mon profil</Link>}
      </section>

      {reviews.length > 0 && (
        <section className="stack">
          <h2>Avis reçus</h2>
          {reviews.map((r) => (
            <div key={r.id} className="card stack">
              <div className="row">
                <strong>{r.author?.full_name ?? "Utilisateur"}</strong>
                <span className="stars"><Star size={16} aria-hidden="true" fill="currentColor" /> {r.rating}/5</span>
              </div>
              {r.comment && <span>{r.comment}</span>}
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
