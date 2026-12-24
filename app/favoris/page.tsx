"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import PageBar from "@/components/PageBar";
import TripPost, { Post } from "@/components/TripPost";
import { useAuthGate } from "@/components/AuthGate";
import { supabase } from "@/lib/supabase";

// Mes favoris : les annonces enregistrées (bouton « Enregistrer » des annonces).
export default function Favoris() {
  const router = useRouter();
  const { user, ready } = useAuthGate();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const uid = user?.id;

  useEffect(() => {
    if (!ready) return;
    if (!uid) {
      router.replace("/connexion");
      return;
    }
    (async () => {
      const { data, error } = await supabase()
        .from("saved_trips")
        .select("created_at, trips(id, traveler_id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, pickup_notes, created_at, status, trip_photos(path), profiles!traveler_id(full_name, verification, avatar_path, avatar_url, rating_avg, deliveries_count))")
        .eq("user_id", uid)
        .order("created_at", { ascending: false });
      if (error) {
        setFailed(true);
        return;
      }
      const rows = (data as unknown as { trips: (Post & { status: string }) | null }[]) ?? [];
      setPosts(rows.map((r) => r.trips).filter((t): t is Post & { status: string } => !!t));
    })();
  }, [ready, uid, router]);

  return (
    <>
      <PageBar title="Mes favoris" Icon={Heart} back="/profil" />
      <main className="stack">
        {failed && <div className="error" role="alert">Impossible de charger vos favoris pour le moment.</div>}
        {!failed && posts === null && <span className="muted">Chargement…</span>}
        {posts?.length === 0 && (
          <div className="notice stack">
            <span>Aucune annonce enregistrée. Utilisez « Enregistrer » sur une annonce pour la retrouver ici.</span>
            <Link href="/trajets" className="btn">Voir les annonces</Link>
          </div>
        )}
        {posts?.map((p) => (
          <TripPost key={p.id} post={p} saved onSavedChange={(id) => setPosts((l) => (l ?? []).filter((x) => x.id !== id))} />
        ))}
      </main>
    </>
  );
}
