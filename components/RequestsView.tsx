"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import { useRouter } from "next/navigation";
import { STATUS_LABEL, dateFr, money } from "@/lib/format";

type Req = {
  id: string; status: string; weight_kg: number; transport_price: number; service_fee: number; currency: string;
  trips: { from_city: string; to_city: string; flight_date: string } | null;
};

// Vue filtrée des demandes de colis que j'ai envoyées (aucune donnée supplémentaire : mêmes demandes que « Mes colis »).
export default function RequestsView({ title, intro, statuses, empty }: { title: string; intro: string; statuses: string[]; empty: string }) {
  const router = useRouter();
  const { user, ready } = useAuthGate();
  const [rows, setRows] = useState<Req[] | null>(null);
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
        .from("shipment_requests")
        .select("id, status, weight_kg, transport_price, service_fee, currency, trips(from_city, to_city, flight_date)")
        .eq("sender_id", uid)
        .in("status", statuses)
        .order("created_at", { ascending: false });
      if (error) setFailed(true);
      else setRows((data as unknown as Req[]) ?? []);
    })();
  }, [ready, uid, router, statuses]);

  return (
    <main className="stack">
      <Link href="/profil" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <div>
        <h1>{title}</h1>
        <p className="muted">{intro}</p>
      </div>
      {failed && <div className="error" role="alert">Impossible de charger la liste pour le moment.</div>}
      {!failed && rows === null && <span className="muted">Chargement…</span>}
      {rows?.length === 0 && <div className="notice">{empty}</div>}
      {rows?.map((r) => (
        <Link key={r.id} href={`/mes-colis/${r.id}`} className="card stack">
          <div className="row">
            <strong>{r.trips ? `${r.trips.from_city} → ${r.trips.to_city}` : "Colis"}</strong>
            <span className="badge">{STATUS_LABEL[r.status] ?? r.status}</span>
          </div>
          <span className="muted">{r.trips ? `${dateFr(r.trips.flight_date)} · ` : ""}{r.weight_kg} kg</span>
          <strong>{money(Number(r.transport_price) + Number(r.service_fee), r.currency)}</strong>
        </Link>
      ))}
    </main>
  );
}
