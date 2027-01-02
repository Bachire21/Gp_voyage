"use client";

import { loc } from "@/lib/i18n";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Megaphone, Plane, Plus, Weight } from "lucide-react";
import PageBar from "@/components/PageBar";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import { money } from "@/lib/format";
import { tripPhotoUrl, withPhotos } from "@/lib/trips";
import { SYMBOL } from "@/lib/format";

// Tarif fixe « document administratif » d'une annonce ouverte : le GP le fixe, le modifie ou le retire (script 023).
function DocPrice({ trip, initial }: { trip: Trip; initial: number | null | undefined }) {
  const [saved, setSaved] = useState<number | null>(initial ?? null);
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setSaved(initial ?? null), [initial]);
  async function save(price: number | null) {
    setBusy(true); setErr(null);
    const { error } = await supabase().rpc("gp_set_doc_price", { p_trip: trip.id, p_price: price });
    setBusy(false);
    if (error) { setErr(error.message.includes("gp_set_doc_price") ? "Fonction indisponible : le script 023 doit être exécuté dans Supabase." : error.message); return; }
    setSaved(price); setEdit(false);
  }
  return (
    <div className="card stack" style={{ marginTop: -8 }}>
      <div className="row">
        <span className="muted">Document administratif (prix fixe)</span>
        <strong>{saved ? money(saved, trip.currency) : "Non accepté"}</strong>
      </div>
      {!edit ? (
        <button type="button" className="btn secondary" onClick={() => { setVal(saved ? String(saved) : ""); setEdit(true); }}>{saved ? "Modifier le tarif document" : "Accepter les documents (fixer un tarif)"}</button>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); const n = Number(val); if (!(n > 0)) { setErr("Indiquez un tarif supérieur à 0."); return; } save(n); }}>
          <label className="field">Tarif par document ({SYMBOL[trip.currency] ?? trip.currency})
            <input type="number" inputMode="decimal" min="1" step="0.5" value={val} onChange={(e) => setVal(e.target.value)} autoFocus />
          </label>
          <div className="row">
            <button className="btn" disabled={busy}>Enregistrer</button>
            {saved ? <button type="button" className="btn secondary" disabled={busy} onClick={() => save(null)}>Ne plus accepter</button> : null}
            <button type="button" className="btn secondary" disabled={busy} onClick={() => setEdit(false)}>Annuler</button>
          </div>
        </form>
      )}
      {err && <div className="error" role="alert">{err}</div>}
    </div>
  );
}

type Trip = { id: string; from_city: string; to_city: string; flight_date: string; kg_total: number; kg_left: number; price_per_kg: number; currency: string; status: string; trip_photos: { path: string }[] | null };

export default function MesTrajets() {
  const { user } = useAuthGate();
  const uid = user?.id;
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [verified, setVerified] = useState(false);
  const [docPrices, setDocPrices] = useState<Record<string, number | null>>({});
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
      // Tarifs documents (script 023), lus à part : ignorés si le script n'est pas installé.
      const ids = ((t.data as Trip[]) ?? []).map((x) => x.id);
      if (ids.length) {
        const d = await sb.from("trips").select("id, doc_price").in("id", ids);
        if (!d.error && d.data) setDocPrices(Object.fromEntries((d.data as { id: string; doc_price: number | null }[]).map((x) => [x.id, x.doc_price])));
      }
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
          <div key={t.id} className="stack">
          <Link href={`/trajets/${t.id}`} className="card ann-card">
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
              <span className="muted"><CalendarDays size={14} aria-hidden="true" /> Départ : {new Date(t.flight_date + "T12:00:00").toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" })}</span>
              <span className="muted"><Weight size={14} aria-hidden="true" /> Capacité : {t.kg_left} / {t.kg_total} kg</span>
              <strong className="price ann-price">{money(Number(t.price_per_kg), t.currency)}/kg</strong>
            </span>
          </Link>
          {t.status === "open" && <DocPrice trip={t} initial={docPrices[t.id]} />}
          </div>
        ))}
      </main>
    </>
  );
}
