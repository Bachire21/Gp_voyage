"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plane } from "lucide-react";
import TripPost, { Post } from "@/components/TripPost";
import { useAuthGate } from "@/components/AuthGate";
import { fetchSavedIds } from "@/lib/tripActions";
import { supabase } from "@/lib/supabase";
import { withPhotos, TripRow, attachDocPrices } from "@/lib/trips";
import { tr } from "@/lib/i18n";

const PAGE = 5;

export default function Feed() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { user } = useAuthGate();
  const [saved, setSavedIds] = useState<Set<string>>(new Set());

  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Lecture publique (sans connexion) : 5 annonces à la fois, la suite se charge à la demande.
  async function load(offset: number) {
    const { data, error } = await withPhotos((ph) =>
      supabase()
        .from("trips")
        .select(`id, traveler_id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, pickup_notes, created_at${ph ? ", trip_photos(path)" : ""}, profiles!traveler_id(full_name, verification, avatar_path, avatar_url, rating_avg, deliveries_count)`)
        .eq("status", "open")
        .gte("flight_date", new Date().toISOString().slice(0, 10))
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE - 1)
    );
    const rows = Array.isArray(data) ? (data as unknown as Post[]) : [];
    return { rows: (await attachDocPrices(rows as unknown as TripRow[])) as unknown as Post[], error };
  }

  useEffect(() => {
    let alive = true;
    load(0).then(({ rows, error }) => {
      if (!alive) return;
      if (error) setFailed(true);
      else { setPosts(rows); setMore(rows.length === PAGE); }
    });
    return () => {
      alive = false;
    };
  }, []);

  async function loadMore() {
    if (!posts || loadingMore) return;
    setLoadingMore(true);
    const { rows, error } = await load(posts.length);
    setLoadingMore(false);
    if (error) { setMoreFailed(true); return; }
    setMoreFailed(false);
    setPosts((cur) => [...(cur ?? []), ...rows.filter((r) => !(cur ?? []).some((c) => c.id === r.id))]);
    setMore(rows.length === PAGE);
  }
  const [moreFailed, setMoreFailed] = useState(false);

  const uid = user?.id;
  useEffect(() => {
    if (!uid) { setSavedIds(new Set()); return; }
    fetchSavedIds(uid).then(setSavedIds).catch(() => {});
  }, [uid]);

  return (
    <section aria-labelledby="feed-title" className="feed">
      <div className="feed-head">
        <h2 id="feed-title"><span className="bar" aria-hidden="true" />{tr("Annonces récentes")}</h2>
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
      {moreFailed && <div className="notice">Impossible de charger la suite pour le moment.</div>}
      {more && (
        <button type="button" className="btn secondary" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? tr("Chargement…") : tr("Voir plus d'annonces")}
        </button>
      )}
      {!user && posts && posts.length > 0 && (
        <div className="card stack" style={{ textAlign: "center" }}>
          <strong>Envie d&apos;aller plus loin ?</strong>
          <span className="muted">Vous pouvez parcourir toutes les annonces librement. Un compte est nécessaire pour enregistrer une annonce, envoyer un colis ou écrire à un GP.</span>
          <Link href="/connexion" className="btn">Se connecter</Link>
          <Link href="/inscription" className="text-link">Créer un compte</Link>
        </div>
      )}
    </section>
  );
}
