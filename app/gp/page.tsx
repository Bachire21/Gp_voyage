"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Clock, FilePen, Plane, Send, XCircle } from "lucide-react";
import Header from "@/components/Header";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import { GP_STATUS_LABEL, GpStatus } from "@/lib/admin";

type Dossier = { status: GpStatus; admin_message: string | null };
type Stats = { trips: number; kg: number; todo: number; active: number; done: number };

// Accueil de l'espace Travailleur GP : état du dossier et chiffres réels de ses trajets et missions.
export default function GpHome() {
  const { user } = useAuthGate();
  const uid = user?.id;
  const [d, setD] = useState<Dossier | null | undefined>(undefined);
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      const [g, t, r] = await Promise.all([
        sb.from("gp_profiles").select("status, admin_message").eq("user_id", uid).maybeSingle(),
        sb.from("trips").select("kg_left, status").eq("traveler_id", uid),
        sb.from("shipment_requests").select("status, trips!inner(traveler_id)").eq("trips.traveler_id", uid),
      ]);
      if (g.error || t.error || r.error) { setFailed(true); return; }
      setD((g.data as Dossier | null) ?? null);
      const trips = (t.data as { kg_left: number; status: string }[]) ?? [];
      const reqs = (r.data as { status: string }[]) ?? [];
      const open = trips.filter((x) => x.status === "open");
      setStats({
        trips: open.length,
        kg: open.reduce((a, x) => a + Number(x.kg_left), 0),
        todo: reqs.filter((x) => x.status === "pending").length,
        active: reqs.filter((x) => ["accepted", "paid", "picked_up", "in_transit", "arrived", "disputed"].includes(x.status)).length,
        done: reqs.filter((x) => x.status === "delivered").length,
      });
    })();
  }, [uid]);

  const approved = d?.status === "approved";

  return (
    <>
      <Header />
      <main className="stack">
        <h1>Espace Voyageur GP</h1>
        {failed && <div className="error" role="alert">Impossible de charger vos informations pour le moment.</div>}

        {d === null && (
          <div className="notice stack">
            <span><FilePen size={16} aria-hidden="true" /> Vous n&apos;avez pas encore déposé votre dossier. Il est nécessaire pour publier des trajets.</span>
            <Link href="/dossier-gp" className="btn">Déposer mon dossier</Link>
          </div>
        )}
        {d && (d.status === "pending" || d.status === "in_review") && (
          <div className="notice"><Clock size={16} aria-hidden="true" /> <strong>{GP_STATUS_LABEL[d.status]}</strong> : votre dossier est en cours d&apos;examen. Vous pourrez publier des trajets après validation.</div>
        )}
        {d?.status === "needs_info" && (
          <div className="error stack">
            <span><FilePen size={16} aria-hidden="true" /> <strong>Informations demandées :</strong> {d.admin_message}</span>
            <Link href="/dossier-gp" className="btn">Compléter mon dossier</Link>
          </div>
        )}
        {d?.status === "rejected" && (
          <div className="error stack">
            <span><XCircle size={16} aria-hidden="true" /> <strong>Dossier refusé.</strong> {d.admin_message}</span>
          </div>
        )}
        {approved && <div className="ok"><BadgeCheck size={16} aria-hidden="true" /> Compte GP validé.</div>}

        {stats && (
          <div className="tiles">
            <Link href="/gp/trajets" className="card tile"><strong>{stats.trips}</strong><span className="muted">Trajets ouverts</span></Link>
            <Link href="/gp/trajets" className="card tile"><strong>{stats.kg}</strong><span className="muted">kg disponibles</span></Link>
            <Link href="/missions" className="card tile"><strong>{stats.todo}</strong><span className="muted">Demandes à traiter</span></Link>
            <Link href="/missions" className="card tile"><strong>{stats.active}</strong><span className="muted">Colis en cours</span></Link>
            <Link href="/missions" className="card tile"><strong>{stats.done}</strong><span className="muted">Colis livrés</span></Link>
          </div>
        )}

        <div className="stack">
          {approved ? (
            <Link href="/publier" className="btn"><Plane size={18} aria-hidden="true" />&nbsp;Publier un trajet</Link>
          ) : (
            <span className="btn secondary" aria-disabled="true">Publier un trajet (après validation)</span>
          )}
          <Link href="/missions" className="btn secondary"><Send size={18} aria-hidden="true" />&nbsp;Mes missions</Link>
        </div>
      </main>
    </>
  );
}
