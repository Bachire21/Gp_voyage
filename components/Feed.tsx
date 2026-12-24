"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plane } from "lucide-react";
import TripPost, { Post } from "@/components/TripPost";
import { useAuthGate } from "@/components/AuthGate";
import { fetchSavedIds } from "@/lib/tripActions";
import { supabase } from "@/lib/supabase";
import { withPhotos } from "@/lib/trips";

export default function Feed() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { user } = useAuthGate();
  const [saved, setSavedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error } = await withPhotos((ph) =>
        supabase()
          .from("trips")
          .select(`id, traveler_id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, pickup_notes, created_at${ph ? ", trip_photos(path)" : ""}, profiles!traveler_id(full_name, verification, avatar_path, avatar_url, rating_avg, deliveries_count)`)
          .eq("status", "open")
          .gte("flight_date", new Date().toISOString().slice(0, 10))
          .order("created_at", { ascending: false })
          .limit(5)
      );
      if (!alive) return;
      if (error) setFailed(true);
      else setPosts((data as unknown as Post[]) ?? []);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const uid = user?.id;
  useEffect(() => {
    if (!uid) { setSavedIds(new Set()); return; }
    fetchSavedIds(uid).then(setSavedIds).catch(() => {});
  }, [uid]);

  return (
    <section aria-labelledby="feed-title" className="feed">
      <div className="feed-head">
        <h2 id="feed-title"><span className="bar" aria-hidden="true" />Annonces récentes</h2>
        <Link href="/trajets" className="more">Voir tout <ArrowRight size={18} aria-hidden="true" /></Link>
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
        <TripPost
          key={p.id}
          post={p}
          saved={saved.has(p.id)}
          onSavedChange={(id, v) => setSavedIds((cur) => { const n = new Set(cur); if (v) n.add(id); else n.delete(id); return n; })}
        />
      ))}
    </section>
  );
}
