"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { money } from "@/lib/format";

export default function Publier() {
  const router = useRouter();
  const [direction, setDirection] = useState("Dakar-Casablanca");
  const [date, setDate] = useState("");
  const [kg, setKg] = useState("8");
  const [price, setPrice] = useState("9");
  const [currency, setCurrency] = useState("EUR");
  const [notes, setNotes] = useState("");
  const [verified, setVerified] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase().auth.getUser();
      if (!u.user) {
        router.push("/connexion");
        return;
      }
      const { data } = await supabase().from("profiles").select("verification").eq("id", u.user.id).single();
      setVerified(data?.verification === "approved");
    })();
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { data: u } = await supabase().auth.getUser();
    const [from, to] = direction.split("-");
    const { error } = await supabase().from("trips").insert({
      traveler_id: u.user!.id,
      from_city: from,
      to_city: to,
      flight_date: date,
      kg_total: Number(kg),
      kg_left: Number(kg),
      price_per_kg: Number(price),
      currency,
      pickup_notes: notes || null,
    });
    setBusy(false);
    if (error) setError(error.message);
    else router.push("/mes-colis");
  }

  if (verified === null) return <main>Chargement…</main>;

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

  return (
    <main className="stack">
      <h1>Publier un trajet</h1>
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
              <option value="EUR">€</option>
              <option value="XOF">FCFA</option>
              <option value="MAD">MAD</option>
            </select>
          </label>
        </div>
        <label className="field">
          Lieux de remise possibles
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex. Dakar centre, près de l'aéroport" />
        </label>
        <div className="ok">Si vous remplissez tous vos kilos : {money(total, currency)}. La commission de GP est payée par l'expéditeur en plus.</div>
        {error && <div className="error">{error}</div>}
        <button className="btn" disabled={busy}>Publier mon trajet</button>
      </form>
    </main>
  );
}
