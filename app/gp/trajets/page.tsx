"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Megaphone, Plane, Plus, Weight } from "lucide-react";
import PageBar from "@/components/PageBar";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import { money } from "@/lib/format";
import { tripPhotoUrl, withPhotos } from "@/lib/trips";

type Trip = { id: string; from_city: string; to_city: string; flight_date: string; kg_total: number; kg_left: number; price_per_kg: number; currency: string; status: string; trip_photos: { path: string }[] | null };

export default function MesTrajets() {
  const { user } = useAuthGate();
  const uid = user?.id;
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [verified, setVerified] = useState(false);
  const [tab, setTab] = useState<"all" | "open" | "closed">("all");

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      const [t, p] = await Promise.all([
        withPhotos((ph) => sb.from("trips").select(`id, from_city, to_city, flight_date, kg_total, kg_left, price_per_kg, currency, status${ph ? ", trip_photos(path)" : ""}`).eq("traveler_id", uid).order("flight_date", { ascending: false })),
        sb.from("profiles").select("verification").eq("id", uid).maybeSingle(),
      ]);
      if (t.error) { setFailed(true); return; }
      setTrips((t.data as Trip[]) ?? []);
      setVerified(p.data?.verification === "approved");
    })();
  }, [uid]);

  const shown = (trips ?? []).filter((t) => tab === "all" || (tab === "open" ? t.status === "open" : t.status !== "open"));
  const LABEL: Record<string, string> = { open: "Disponible", closed: "Clôturée", cancelled: "Annulée" };
  return (
    <>
      <PageBar title="Annonces" Icon={Megaphone} back="/gp" right={verified ? <Link href="/publier" className="icon-btn" aria-label="Publier une annonce"><Plus size={24} aria-hidden="true" /></Link> : undefined} />
      <main className="stack">
        <div className="seg" role="tablist" aria-label="Filtrer mes annonces">
          <button type="button" role="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>Toutes</button>
          <button type="button" role="tab" aria-selected={tab === "open"} onClick={() => setTab("open")}>Disponibles</button>
          <button type="button" role="tab" aria-selected={tab === "closed"} onClick={() => setTab("closed")}>Clôturées</button>
        </div>
        {verified ? (
          <Link href="/publier" className="btn"><Plane size={18} aria-hidden="true" />&nbsp;Publier une annonce</Link>
        ) : (
          <div className="notice">Vous pourrez publier une annonce une fois votre compte GP validé. <Link href="/dossier-gp" className="inline-link">Voir mon dossier</Link></div>
        )}
        {failed && <div className="error" role="alert">Impossible de charger vos annonces.</div>}
        {trips === null && !failed && <span className="muted">Chargement…</span>}
        {trips && trips.length === 0 && <div className="notice">Aucune annonce publiée pour l&apos;instant.</div>}
        {trips && trips.length > 0 && shown.length === 0 && <div className="notice">Aucune annonce dans cette catégorie.</div>}
        {shown.map((t) => (
          <Link key={t.id} href={`/trajets/${t.id}`} className="card ann-card">
            <span className="ann-photo">
              {t.trip_photos?.[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tripPhotoUrl(t.trip_photos[0].path)} alt="" loading="lazy" />
              ) : (
                <Plane size={30} aria-hidden="true" />
              )}
            </span>
            <span className="ann-body">
              <span className={`pill ${t.status === "open" ? "pill-done" : "pill-other"}`}>{LABEL[t.status] ?? t.status}</span>
              <strong>{t.from_city} → {t.to_city}</strong>
              <span className="muted"><CalendarDays size={14} aria-hidden="true" /> Départ : {new Date(t.flight_date + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}</span>
              <span className="muted"><Weight size={14} aria-hidden="true" /> Capacité : {t.kg_left} / {t.kg_total} kg</span>
              <strong className="price ann-price">{money(Number(t.price_per_kg), t.currency)}/kg</strong>
            </span>
          </Link>
        ))}
      </main>
    </>
  );
}
