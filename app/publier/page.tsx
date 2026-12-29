"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { dateFr, money } from "@/lib/format";
import { CalendarDays, FileText, ImagePlus, MapPin, Scale, X } from "lucide-react";
import { MAX_TRIP_PHOTOS, uploadTripPhotos } from "@/lib/trips";
import { validateImage } from "@/lib/image";

// Annonces prêtes à l'emploi : le GP choisit un modèle, puis n'a qu'à régler la date, le prix et les kilos.
const MODELES = [
  { key: "dkr", label: "Dakar → Casablanca", direction: "Dakar-Casablanca", currency: "XOF", kg: 20, price: 5000, doc: 3000, notes: "Remise à Dakar, centre-ville ou près de l'aéroport (à préciser)" },
  { key: "cas", label: "Casablanca → Dakar", direction: "Casablanca-Dakar", currency: "MAD", kg: 20, price: 70, doc: 50, notes: "Remise à Casablanca, centre-ville ou près de l'aéroport (à préciser)" },
];

export default function Publier() {
  const router = useRouter();
  const [direction, setDirection] = useState("Dakar-Casablanca");
  const [date, setDate] = useState("");
  const [kg, setKg] = useState("8");
  const [price, setPrice] = useState("9");
  const [docPrice, setDocPrice] = useState("");
  const [currency, setCurrency] = useState("MAD");
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [published, setPublished] = useState<null | { failed: number }>(null);
  const previews = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  const [notes, setNotes] = useState("");
  const [verified, setVerified] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [modele, setModele] = useState<string | null>(null);
  const [last, setLast] = useState<null | { direction: string; kg: number; price: number; currency: string; notes: string | null; doc: number | null }>(null);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase().auth.getUser();
      if (!u.user) {
        router.push("/connexion?espace=gp");
        return;
      }
      const { data } = await supabase().from("profiles").select("verification").eq("id", u.user.id).single();
      setVerified(data?.verification === "approved");
      // Dernière annonce du GP : proposée comme modèle (données réelles, à vérifier avant de publier).
      const t = await supabase().from("trips").select("id, from_city, to_city, kg_total, price_per_kg, currency, pickup_notes").eq("traveler_id", u.user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (t.data) {
        const row = t.data as { id: string; from_city: string; to_city: string; kg_total: number; price_per_kg: number; currency: string; pickup_notes: string | null };
        const d = await supabase().from("trips").select("doc_price").eq("id", row.id).maybeSingle();
        setLast({ direction: `${row.from_city}-${row.to_city}`, kg: Number(row.kg_total), price: Number(row.price_per_kg), currency: row.currency, notes: row.pickup_notes, doc: d.error ? null : (d.data as { doc_price: number | null } | null)?.doc_price ?? null });
      }
    })();
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { data: u } = await supabase().auth.getUser();
    const [from, to] = direction.split("-");
    const { data: created, error } = await supabase().from("trips").insert({
      traveler_id: u.user!.id,
      from_city: from,
      to_city: to,
      flight_date: date,
      kg_total: Number(kg),
      kg_left: Number(kg),
      price_per_kg: Number(price),
      ...(docPrice.trim() ? { doc_price: Number(docPrice) } : {}),
      currency,
      pickup_notes: notes || null,
    }).select("id").single();
    if (error || !created) {
      setBusy(false);
      setError(error?.message ?? "Publication impossible pour le moment.");
      return;
    }
    // L'annonce existe : les photos sont envoyées ensuite, un échec est signalé sans faux succès.
    const failed = photos.length ? await uploadTripPhotos(created.id, u.user!.id, photos) : 0;
    setBusy(false);
    if (failed === 0) router.push("/gp/trajets");
    else setPublished({ failed });
  }

  function addPhotos(list: FileList | null) {
    setPhotoError(null);
    if (!list) return;
    const next = [...photos];
    for (const f of Array.from(list)) {
      if (next.length >= MAX_TRIP_PHOTOS) { setPhotoError(`${MAX_TRIP_PHOTOS} photos maximum.`); break; }
      try { validateImage(f); next.push(f); } catch (e) { setPhotoError((e as Error).message); }
    }
    setPhotos(next);
  }

  if (verified === null) return <main>Chargement…</main>;

  if (published) {
    return (
      <main className="stack">
        <div className="ok">Votre trajet est publié.</div>
        <div className="notice">{published.failed} photo{published.failed > 1 ? "s" : ""} n&apos;{published.failed > 1 ? "ont" : "a"} pas pu être envoyée{published.failed > 1 ? "s" : ""}. L&apos;annonce est en ligne sans {published.failed > 1 ? "ces photos" : "cette photo"}.</div>
        <Link href="/gp/trajets" className="btn">Voir mes trajets</Link>
      </main>
    );
  }

  if (!verified) {
    return (
      <main className="stack">
        <h1>Publier un trajet</h1>
        <div className="notice">Votre identité doit être vérifiée avant de publier un trajet. C'est ce qui rassure les expéditeurs.</div>
        <Link href="/dossier-gp" className="btn">Compléter mon dossier GP</Link>
      </main>
    );
  }

  const total = (Number(kg) || 0) * (Number(price) || 0);
  const [pf, pt] = direction.split("-");
  function useModele(k: string) {
    const m = MODELES.find((x) => x.key === k);
    if (!m) return;
    setModele(k); setDirection(m.direction); setCurrency(m.currency); setKg(String(m.kg)); setPrice(String(m.price));
    setDocPrice(String(m.doc)); setNotes(m.notes); setDate("");
  }
  function reuseLast() {
    if (!last) return;
    setDirection(last.direction); setKg(String(last.kg)); setPrice(String(last.price)); setCurrency(last.currency);
    setNotes(last.notes ?? ""); setDocPrice(last.doc ? String(last.doc) : ""); setDate("");
  }

  return (
    <main className="stack">
      <h1>Publier un trajet</h1>
      <section className="card stack" aria-label="Modèles d'annonce">
        <strong>Annonces prêtes à l&apos;emploi</strong>
        <span className="muted">Choisissez un modèle : il remplit l&apos;annonce pour vous. Vous n&apos;avez plus qu&apos;à changer la date, le prix et les kilos.</span>
        <div className="dir-pick">
          {MODELES.map((m) => (
            <button key={m.key} type="button" className={modele === m.key ? "on" : ""} aria-pressed={modele === m.key} onClick={() => useModele(m.key)}>{m.label}</button>
          ))}
        </div>
        {modele && <div className="notice">Modèle chargé : les prix et les kilos sont des valeurs de départ. <strong>Choisissez la date du vol et vérifiez le prix avant de publier.</strong></div>}
      </section>
      {last && (
        <button type="button" className="btn secondary" onClick={reuseLast}>
          Reprendre ma dernière annonce ({last.direction.replace("-", " → ")}, {last.kg} kg)
        </button>
      )}

      <section aria-label="Aperçu de l'annonce" className="stack" style={{ gap: 10 }}>
        <span className="muted">Aperçu : voici ce que verront les clients. Il se met à jour pendant que vous remplissez le formulaire.</span>
        <div className="fiche-hero">
          <span className="fiche-route"><MapPin size={18} aria-hidden="true" /> {pf} <span aria-hidden="true">→</span> {pt}</span>
          <span className="fiche-date"><CalendarDays size={16} aria-hidden="true" /> {date ? dateFr(date) : "Date du vol à choisir"}</span>
        </div>
        <div className="fiche-grid">
          <div><Scale size={20} aria-hidden="true" /><strong>{Number(kg) || 0} kg</strong><span className="muted">disponibles</span></div>
          <div><span className="fiche-ico-txt" aria-hidden="true">{currency === "MAD" ? "DH" : "F"}</span><strong>{money(Number(price) || 0, currency)}</strong><span className="muted">par kilo</span></div>
          {Number(docPrice) > 0 ? <div><FileText size={20} aria-hidden="true" /><strong>{money(Number(docPrice), currency)}</strong><span className="muted">par document</span></div> : null}
        </div>
        {notes.trim() && <div className="card stack"><strong>Remise du colis</strong><span>{notes.trim()}</span></div>}
      </section>

      <form className="card stack" onSubmit={submit}>
        <label className="field">
          Trajet
          <select value={direction} onChange={(e) => setDirection(e.target.value)}>
            <option value="Dakar-Casablanca">Dakar → Casablanca</option>
            <option value="Casablanca-Dakar">Casablanca → Dakar</option>
          </select>
        </label>
        <label className="field">
          Date du vol
          <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="field">
          Kilos disponibles
          <input type="number" min="1" step="0.5" value={kg} onChange={(e) => setKg(e.target.value)} required />
        </label>
        <div className="row" style={{ alignItems: "flex-end" }}>
          <label className="field" style={{ flex: 1 }}>
            Prix par kilo
            <input type="number" min="0.5" step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </label>
          <label className="field" style={{ width: 110 }}>
            Devise
            <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="MAD">DH</option>
              <option value="XOF">FCFA</option>
            </select>
          </label>
        </div>
        <label className="field">
          Tarif par document administratif (facultatif)
          <input type="number" inputMode="decimal" min="1" step="0.5" placeholder="Ex. 50" value={docPrice} onChange={(e) => setDocPrice(e.target.value)} />
          <span className="muted">Enveloppe, casier judiciaire, extrait d&apos;acte… : un prix fixe par document, sans poids. Laissez vide si vous n&apos;en transportez pas.</span>
        </label>
        <label className="field">
          Lieux de remise possibles
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex. Dakar centre, près de l'aéroport" />
        </label>
        <div className="ff">
          <span className="ff-label">Photos de l&apos;annonce (facultatif, {MAX_TRIP_PHOTOS} maximum)</span>
          <div className="photos">
            {previews.map((u, i) => (
              <div className="photo" key={u}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt={`Photo ${i + 1} de l'annonce`} />
                <button type="button" aria-label={`Retirer la photo ${i + 1}`} onClick={() => setPhotos(photos.filter((_, j) => j !== i))}><X size={16} aria-hidden="true" /></button>
              </div>
            ))}
            {photos.length < MAX_TRIP_PHOTOS && (
              <label className="photo add">
                <ImagePlus size={22} aria-hidden="true" />
                <span>Ajouter</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
              </label>
            )}
          </div>
          {photoError && <span className="ff-err" role="alert">{photoError}</span>}
        </div>
        <div className="ok">Si vous remplissez tous vos kilos : {money(total, currency)}. La commission de GP est payée par l'expéditeur en plus.</div>
        {error && <div className="error">{error}</div>}
        <button className="btn" disabled={busy}>{busy ? "Publication…" : "Publier mon trajet"}</button>
      </form>
    </main>
  );
}
