"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plane } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import { money } from "@/lib/format";

type Trip = { id: string; from_city: string; to_city: string; flight_date: string; kg_total: number; kg_left: number; price_per_kg: number; currency: string; status: string };

export default function MesTrajets() {
  const { user } = useAuthGate();
  const uid = user?.id;
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      const [t, p] = await Promise.all([
        sb.from("trips").select("id, from_city, to_city, flight_date, kg_total, kg_left, price_per_kg, currency, status").eq("traveler_id", uid).order("flight_date", { ascending: false }),
        sb.from("profiles").select("verification").eq("id", uid).maybeSingle(),
      ]);
      if (t.error) { setFailed(true); return; }
      setTrips((t.data as Trip[]) ?? []);
      setVerified(p.data?.verification === "approved");
    })();
  }, [uid]);

  return (
    <main className="stack">
      <h1>Mes trajets</h1>
      {verified ? (
        <Link href="/publier" className="btn"><Plane size={18} aria-hidden="true" />&nbsp;Publier un trajet</Link>
      ) : (
        <div className="notice">Vous pourrez publier un trajet une fois votre compte GP validé. <Link href="/dossier-gp" className="inline-link">Voir mon dossier</Link></div>
      )}
      {failed && <div className="error" role="alert">Impossible de charger vos trajets.</div>}
      {trips === null && !failed && <span className="muted">Chargement…</span>}
      {trips?.length === 0 && <div className="notice">Aucun trajet publié pour l&apos;instant.</div>}
      {trips?.map((t) => (
        <Link key={t.id} href={`/trajets/${t.id}`} className="card stack" style={{ textDecoration: "none", color: "inherit" }}>
          <strong>{t.from_city} → {t.to_city}</strong>
          <span className="muted">{new Date(t.flight_date).toLocaleDateString("fr-FR")} · {t.kg_left} / {t.kg_total} kg disponibles · {money(Number(t.price_per_kg), t.currency)}/kg</span>
          <span className="badge-soft">{t.status === "open" ? "Ouvert" : t.status === "closed" ? "Clôturé" : t.status === "cancelled" ? "Annulé" : t.status}</span>
        </Link>
      ))}
    </main>
  );
}
