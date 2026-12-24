"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, CalendarDays, MapPin, RotateCcw, Search, Star } from "lucide-react";
import PageBar from "@/components/PageBar";
import Avatar from "@/components/Avatar";
import TripResult, { ResultTrip } from "@/components/TripResult";
import { supabase } from "@/lib/supabase";

const CITIES = ["Casablanca", "Dakar"];
type Sort = "date" | "prix" | "places" | "note";
type Gp = { id: string; full_name: string; avatar_path: string | null; avatar_url: string | null; rating_avg: number | null; deliveries_count: number };

function Results() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get("onglet") === "gp" ? "gp" : "trajets";
  const sens = params.get("sens") ?? ""; // vide = tous les sens (les annonces de tous les GP)
  const [f0, t0] = sens.split("-");
  const date = params.get("date") ?? "";
  const kg = params.get("kg") ?? "";
  const q = (params.get("q") ?? "").trim();

  const [from, setFrom] = useState(CITIES.includes(f0) ? f0 : "");
  const [to, setTo] = useState(CITIES.includes(t0) && t0 !== f0 ? t0 : "");
  const [d, setD] = useState(date);
  const [w, setW] = useState(kg);
  const [name, setName] = useState(q);
  const [sort, setSort] = useState<Sort>("date");
  const [trips, setTrips] = useState<ResultTrip[] | null>(null);
  const [gps, setGps] = useState<Gp[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [sf, st] = sens.split("-");
  useEffect(() => {
    if (tab !== "trajets") return;
    setTrips(null);
    setError(null);
    const run = async (withPhotos: boolean) => {
      const cols = `id, traveler_id, from_city, to_city, flight_date, kg_left, price_per_kg, currency${withPhotos ? ", trip_photos(path)" : ""}, profiles!traveler_id(full_name, verification, avatar_path, avatar_url, rating_avg, deliveries_count)`;
      let qy = supabase()
        .from("trips")
        .select(cols)
        .eq("status", "open")
        .gte("flight_date", date || new Date().toISOString().slice(0, 10))
        .order("flight_date");
      if (sf && st) qy = qy.eq("from_city", sf).eq("to_city", st);
      if (kg) qy = qy.gte("kg_left", Number(kg));
      return qy;
    };
    (async () => {
      let r = await run(true);
      if (r.error) r = await run(false); // les photos d'annonces (script 010) peuvent ne pas être installées
      if (r.error) setError(`Impossible de charger les résultats pour le moment. (${r.error.message})`);
      else setTrips((r.data as unknown as ResultTrip[]) ?? []);
    })();
  }, [tab, sf, st, date, kg]);

  useEffect(() => {
    if (tab !== "gp") return;
    setGps(null);
    setError(null);
    supabase()
      .from("profiles")
      .select("id, full_name, avatar_path, avatar_url, rating_avg, deliveries_count")
      .eq("account_type", "gp")
      .eq("verification", "approved")
      .order("rating_avg", { ascending: false, nullsFirst: false })
      .limit(50)
      .then(({ data, error }: { data: unknown; error: { message: string } | null }) => {
        if (error) setError("Impossible de charger les GP pour le moment.");
        else setGps((data as Gp[]) ?? []);
      });
  }, [tab]);

  function go(extra: Record<string, string>) {
    const p = new URLSearchParams();
    const all = { sens: from && to ? `${from}-${to}` : "", date: d, kg: w, q: name.trim(), ...extra };
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v);
    router.replace(`/trajets?${p.toString()}`);
  }

  const shown = useMemo(() => {
    let l = trips ?? [];
    if (q) l = l.filter((t) => (t.profiles?.full_name ?? "").toLowerCase().includes(q.toLowerCase()));
    const s = [...l];
    if (sort === "prix") s.sort((a, b) => a.price_per_kg - b.price_per_kg);
    else if (sort === "places") s.sort((a, b) => b.kg_left - a.kg_left);
    else if (sort === "note") s.sort((a, b) => (b.profiles?.rating_avg ?? 0) - (a.profiles?.rating_avg ?? 0));
    return s;
  }, [trips, q, sort]);
  const gpShown = (gps ?? []).filter((g) => !q || g.full_name.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageBar title="Recherche" back="/" right={<Link href="/trajets" className="icon-btn" aria-label="Réinitialiser les filtres"><RotateCcw size={20} aria-hidden="true" /></Link>} />
      <main className="stack">
        <div className="seg" role="tablist" aria-label="Type de recherche">
          <button type="button" role="tab" aria-selected={tab === "trajets"} onClick={() => go({ onglet: "" })}>Trajets</button>
          <button type="button" role="tab" aria-selected={tab === "gp"} onClick={() => go({ onglet: "gp" })}>GP vérifiés</button>
        </div>

        <form
          className="card sform"
          onSubmit={(e) => {
            e.preventDefault();
            go({ onglet: tab === "gp" ? "gp" : "" });
          }}
        >
          <div className="sfield">
            <label htmlFor="s-name"><Search size={20} aria-hidden="true" /> <span><b>Nom du GP</b><small>Facultatif</small></span></label>
            <input id="s-name" type="search" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rechercher un GP…" maxLength={60} />
          </div>
          {tab === "trajets" && (
            <>
              <div className="sfield">
                <label htmlFor="s-from"><MapPin size={20} aria-hidden="true" /> <span><b>Départ</b></span></label>
                <select id="s-from" value={from} onChange={(e) => { setFrom(e.target.value); setTo(e.target.value === "" ? "" : e.target.value === "Dakar" ? "Casablanca" : "Dakar"); }}>
                  <option value="">Toutes les villes</option>
                  {CITIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="sfield">
                <label htmlFor="s-to"><MapPin size={20} aria-hidden="true" /> <span><b>Destination</b></span></label>
                <select id="s-to" value={to} onChange={(e) => { setTo(e.target.value); setFrom(e.target.value === "" ? "" : e.target.value === "Dakar" ? "Casablanca" : "Dakar"); }}>
                  <option value="">Toutes les villes</option>
                  {CITIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="sfield">
                <label htmlFor="s-date"><CalendarDays size={20} aria-hidden="true" /> <span><b>À partir du</b><small>Facultatif</small></span></label>
                <input id="s-date" type="date" value={d} onChange={(e) => setD(e.target.value)} />
              </div>
              <div className="sfield">
                <label htmlFor="s-kg"><span className="kg-ico" aria-hidden="true">kg</span> <span><b>Poids à envoyer</b><small>Facultatif</small></span></label>
                <input id="s-kg" type="number" min="1" step="0.5" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} placeholder="Ex. 8" />
              </div>
            </>
          )}
          <button type="submit" className="btn"><Search size={18} aria-hidden="true" />&nbsp;Rechercher</button>
        </form>

        {error && <div className="error" role="alert">{error}</div>}

        {tab === "trajets" && (
          <>
            <div className="res-head">
              <h2>Résultats {trips ? `(${shown.length})` : ""}</h2>
              <label className="sort">Trier par
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Trier les résultats">
                  <option value="date">Date</option>
                  <option value="prix">Prix</option>
                  <option value="places">Places</option>
                  <option value="note">Note</option>
                </select>
              </label>
            </div>
            {!error && trips === null && <span className="muted">Chargement…</span>}
            {trips && shown.length === 0 && <div className="notice">Aucun voyageur pour ces critères. Essayez une autre date.</div>}
            {shown.map((t) => <TripResult key={t.id} trip={t} />)}
          </>
        )}

        {tab === "gp" && (
          <>
            <div className="res-head"><h2>GP vérifiés {gps ? `(${gpShown.length})` : ""}</h2></div>
            {!error && gps === null && <span className="muted">Chargement…</span>}
            {gps && gpShown.length === 0 && <div className="notice">Aucun GP vérifié pour le moment.</div>}
            {gpShown.map((g) => (
              <Link key={g.id} href={`/profil/${g.id}`} className="card gp-row">
                <Avatar path={g.avatar_path} external={g.avatar_url} size={56} name={g.full_name} />
                <span className="gp-row-main">
                  <strong>{g.full_name} <BadgeCheck size={16} className="verified" aria-label="Identité vérifiée" /></strong>
                  <span className="muted">{g.rating_avg ? <><Star size={13} fill="#f2a900" color="#f2a900" aria-hidden="true" /> {g.rating_avg} ({g.deliveries_count} avis)</> : "Nouveau GP"}</span>
                </span>
                <span className="res-more">Voir le profil →</span>
              </Link>
            ))}
          </>
        )}
      </main>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main>Chargement…</main>}>
      <Results />
    </Suspense>
  );
}
