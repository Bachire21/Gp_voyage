"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import { STATUS_LABEL, dateFr, money } from "@/lib/format";
import { sizeLabel } from "@/lib/requests";
import { INVOICE_STATUSES } from "@/lib/invoice";
import InvoiceButton from "@/components/InvoiceButton";

type Req = {
  id: string; status: string; weight_kg: number; parcel_type: string | null; quantity: number | null; transport_price: number | null; service_fee: number | null; currency: string | null;
  from_city: string; to_city: string; created_at: string;
};

// Mes factures : une facture PDF par demande dont le tarif est accepté (même règle que le bouton du détail du colis).
export default function Factures() {
  const router = useRouter();
  const { user, ready } = useAuthGate();
  const [rows, setRows] = useState<Req[] | null>(null);
  const [failed, setFailed] = useState(false);
  const uid = user?.id;

  useEffect(() => {
    if (!ready) return;
    if (!uid) { router.replace("/connexion"); return; }
    (async () => {
      const { data, error } = await supabase()
        .from("shipment_requests")
        .select("id, status, weight_kg, parcel_type, quantity, transport_price, service_fee, currency, from_city, to_city, created_at")
        .eq("sender_id", uid)
        .in("status", INVOICE_STATUSES)
        .not("transport_price", "is", null)
        .order("created_at", { ascending: false });
      if (error) setFailed(true);
      else setRows(Array.isArray(data) ? (data as unknown as Req[]) : []);
    })();
  }, [ready, uid, router]);

  return (
    <main className="stack">
      <Link href="/profil" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <div>
        <h1>Mes factures</h1>
        <p className="muted">Une facture est disponible dès que le voyageur a accepté votre demande et fixé le tarif.</p>
      </div>
      {failed && <div className="error" role="alert">Impossible de charger vos factures pour le moment.</div>}
      {!failed && rows === null && <span className="muted">Chargement…</span>}
      {rows?.length === 0 && <div className="notice">Aucune facture pour le moment.</div>}
      {rows?.map((r) => (
        <div key={r.id} className="card stack">
          <div className="row">
            <strong>{r.from_city} → {r.to_city}</strong>
            <span className="badge">{STATUS_LABEL[r.status] ?? r.status}</span>
          </div>
          <span className="muted">Facture GPV-{r.id.slice(0, 8).toUpperCase()} · {dateFr(r.created_at)} · {sizeLabel(r)}</span>
          <strong>{money(Number(r.transport_price) + Number(r.service_fee ?? 0), r.currency ?? "MAD")}</strong>
          <InvoiceButton requestId={r.id} />
          <Link href={`/mes-colis/${r.id}`} className="text-link">Voir le colis</Link>
        </div>
      ))}
    </main>
  );
}
