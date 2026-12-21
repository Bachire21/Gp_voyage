"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, CalendarDays, ChevronRight, Plane, Tag, Weight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { tripPhotoUrl } from "@/lib/trips";
import { ago, dateFr, money } from "@/lib/format";

type Post = {
  id: string;
  from_city: string;
  to_city: string;
  flight_date: string;
  kg_left: number;
  price_per_kg: number;
  currency: string;
  pickup_notes: string | null;
  created_at: string;
  trip_photos: { path: string }[] | null;
  profiles: { full_name: string; verification: string } | null;
};

export default function Feed() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error } = await supabase()
        .from("trips")
        .select("id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, pickup_notes, created_at, trip_photos(path), profiles(full_name, verification)")
        .eq("status", "open")
        .gte("flight_date", new Date().toISOString().slice(0, 10))
        .order("created_at", { ascending: false })
        .limit(5);
      if (!alive) return;
      if (error) setFailed(true);
      else setPosts((data as unknown as Post[]) ?? []);
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section aria-labelledby="feed-title" className="feed">
      <div className="feed-head">
        <div>
          <h2 id="feed-title"><span className="bar" aria-hidden="true" />Fil d&apos;actualité</h2>
          <p className="muted">Les trajets publiés par les voyageurs GP</p>
        </div>
        <Link href="/trajets" className="more">Voir plus <ChevronRight size={18} aria-hidden="true" /></Link>
      </div>

      {failed && <div className="notice">Impossible de charger les annonces pour le moment.</div>}
      {!failed && posts === null && <div className="muted">Chargement…</div>}
      {posts?.length === 0 && (
        <div className="card feed-empty">
          <Plane size={28} aria-hidden="true" />
          <strong>Aucune annonce pour le moment</strong>
          <span className="muted">Les trajets publiés par les voyageurs vérifiés apparaîtront ici.</span>
        </div>
      )}
      {posts?.map((p) => (
        <Link key={p.id} href={`/trajets/${p.id}`} className="card post">
          <div className="post-author">
            <span className="avatar" aria-hidden="true">{(p.profiles?.full_name ?? "V").charAt(0).toUpperCase()}</span>
            <div>
              <strong>{p.profiles?.full_name ?? "Voyageur"}</strong>
              {p.profiles?.verification === "approved" && (
                <BadgeCheck size={16} className="verified" aria-label="Identité vérifiée" />
              )}
              <div className="muted">{ago(p.created_at)}</div>
            </div>
          </div>
          <ul className="post-facts">
            <li><Plane size={18} aria-hidden="true" /><span><b>{p.from_city} → {p.to_city}</b></span></li>
            <li><CalendarDays size={18} aria-hidden="true" /><span>{dateFr(p.flight_date)}</span></li>
            <li><Weight size={18} aria-hidden="true" /><span>{p.kg_left} kg disponibles</span></li>
            <li><Tag size={18} aria-hidden="true" /><span>{money(p.price_per_kg, p.currency)} / kg</span></li>
          </ul>
          {p.pickup_notes && <p className="post-notes">{p.pickup_notes}</p>}
          {p.trip_photos && p.trip_photos.length > 0 && (
            <div className="post-photos" data-n={Math.min(p.trip_photos.length, 4)}>
              {p.trip_photos.slice(0, 4).map((ph, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={ph.path} src={tripPhotoUrl(ph.path)} alt={`Photo ${i + 1} de l'annonce`} loading="lazy" />
              ))}
            </div>
          )}
        </Link>
      ))}
    </section>
  );
}
