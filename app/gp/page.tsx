"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, BarChart3, Camera, Loader2, PencilLine, Clock, FilePen, MapPin, Package, Plane, Send, Star, Users, XCircle, CalendarDays, Weight } from "lucide-react";
import Header from "@/components/Header";
import Avatar from "@/components/Avatar";
import { supabase } from "@/lib/supabase";
import { expireStaleRequests } from "@/lib/requests";
import { useAuthGate } from "@/components/AuthGate";
import { GP_KIND_LABEL, GP_STATUS_LABEL, GpStatus } from "@/lib/admin";
import { money } from "@/lib/format";
import { tripPhotoUrl } from "@/lib/trips";
import { tr, loc } from "@/lib/i18n";

type Dossier = { status: GpStatus; admin_message: string | null; kind: string; bio_pro: string };
type Me = { full_name: string; avatar_path: string | null; avatar_url: string | null; verification: string };
type Stats = { trips_total: number; trips_open: number; clients: number; delivered: number; rating_avg: number | null; reviews_count: number };
type Next = { id: string; from_city: string; to_city: string; flight_date: string; kg_left: number; kg_total: number; price_per_kg: number; currency: string };
type Trip = { id: string; from_city: string; to_city: string; flight_date: string; kg_left: number; price_per_kg: number; currency: string; status: string; trip_photos: { path: string }[] | null };

// Accueil de l'espace Travailleur GP : profil, chiffres réels, raccourcis et dernières annonces.
export default function GpHome() {
  const { user } = useAuthGate();
  const uid = user?.id;
  const [me, setMe] = useState<Me | null>(null);
  const [d, setD] = useState<Dossier | null | undefined>(undefined);
  const [city, setCity] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [todo, setTodo] = useState(0);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [next, setNext] = useState<Next | null>(null);
  const [failed, setFailed] = useState(false);
  const [statsFailed, setStatsFailed] = useState(false);
  const [editBio, setEditBio] = useState<string | null>(null);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioMsg, setBioMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      await expireStaleRequests();
      const [p, g, c, st, t, r] = await Promise.all([
        sb.from("profiles").select("full_name, avatar_path, avatar_url, verification").eq("id", uid).maybeSingle(),
        sb.from("gp_profiles").select("status, admin_message, kind, bio_pro").eq("user_id", uid).maybeSingle(),
        sb.from("profile_private").select("city").eq("user_id", uid).maybeSingle(),
        sb.rpc("gp_stats"),
        sb.from("trips").select("id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, status, trip_photos(path)").eq("traveler_id", uid).order("created_at", { ascending: false }).limit(3),
        sb.from("shipment_requests").select("id, trips!inner(traveler_id)", { count: "exact", head: true }).eq("trips.traveler_id", uid).eq("status", "pending"),
      ]);
      // Chaque bloc est indépendant : une erreur sur un bloc n'empêche pas d'afficher les autres.
      let tr = t;
      if (tr.error) {
        const retry = await sb.from("trips").select("id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, status").eq("traveler_id", uid).order("created_at", { ascending: false }).limit(3);
        tr = retry as typeof t;
      }
      if (p.error) setFailed(true);
      else setMe(p.data as Me | null);
      if (!g.error) setD((g.data as Dossier | null) ?? null);
      setCity((c.data as { city: string | null } | null)?.city ?? null);
      if (st.error) setStatsFailed(true);
      else setStats(st.data as Stats);
      if (tr.error) setFailed(true);
      else setTrips((tr.data as unknown as Trip[]) ?? []);
      setTodo(r.count ?? 0);
      // Prochain départ : trajet ouvert dont la date est la plus proche.
      const nx = await sb.from("trips").select("id, from_city, to_city, flight_date, kg_left, kg_total, price_per_kg, currency").eq("traveler_id", uid).eq("status", "open").gte("flight_date", new Date().toISOString().slice(0, 10)).order("flight_date").limit(1).maybeSingle();
      if (!nx.error) setNext((nx.data as Next | null) ?? null);
    })();
  }, [uid]);

  const approved = d?.status === "approved";

  // La présentation ne change à l'écran qu'après la confirmation du serveur ; le statut de vérification reste intact.
  async function saveBio() {
    if (editBio === null) return;
    const v = editBio.trim();
    if (v.length < 20) { setBioMsg({ type: "error", text: "La présentation doit faire au moins 20 caractères." }); return; }
    setBioBusy(true); setBioMsg(null);
    const { error } = await supabase().rpc("gp_update_bio", { p_bio: v });
    setBioBusy(false);
    if (error) {
      setBioMsg({ type: "error", text: /gp_update_bio|schema cache|function/i.test(error.message) ? "Modification indisponible : le script 021_gp_presentation.sql n'a pas encore été exécuté." : error.message });
      return;
    }
    setD((x) => (x ? { ...x, bio_pro: v } : x));
    setEditBio(null);
    setBioMsg({ type: "ok", text: "Présentation modifiée." });
  }

  return (
    <>
      <Header gp />
      <main className="stack gp-home">
        {failed && <div className="error" role="alert">Impossible de charger vos informations pour le moment.</div>}

        <section className="gp-profile">
          <div className="gp-cover" aria-hidden="true">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/cover-default.jpg" alt="" style={{ objectPosition: "center 35%" }} /></div>
          <div className="gp-avatar">
            <Avatar path={me?.avatar_path} external={me?.avatar_url} size={104} name={me?.full_name} />
            <Link href="/profil/modifier" className="gp-camera" aria-label="Changer ma photo de profil"><Camera size={16} aria-hidden="true" /></Link>
          </div>
          <div className="gp-id">
            <h1 className="gp-name">{me?.full_name ?? "…"} {me?.verification === "approved" && <BadgeCheck size={22} className="verified" aria-label={tr("GP vérifié")} />}</h1>
            <div className="gp-chips">
              {approved && <span className="badge"><BadgeCheck size={14} aria-hidden="true" /> {tr("GP vérifié")}</span>}
              <span className="chip-soft">{d ? GP_KIND_LABEL[d.kind] ?? d.kind : "Voyageur GP"}</span>
              {city && <span className="chip-soft"><MapPin size={13} aria-hidden="true" /> {city}</span>}
            </div>
            {editBio === null ? (
              <>
                {d?.bio_pro && <p className="gp-bio">{d.bio_pro}</p>}
                {d && <button type="button" className="inline-link gp-bio-edit" onClick={() => { setBioMsg(null); setEditBio(d.bio_pro); }}><PencilLine size={16} aria-hidden="true" /> Modifier ma présentation</button>}
              </>
            ) : (
              <div className="stack gp-bio-form">
                <label htmlFor="bio-pro">Ma présentation professionnelle</label>
                <textarea id="bio-pro" rows={5} maxLength={1000} value={editBio} onChange={(e) => setEditBio(e.target.value)} />
                <span className="ff-hint" style={{ textAlign: "right" }}>{editBio.trim().length}/1000 · 20 caractères minimum</span>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" className="btn" onClick={saveBio} disabled={bioBusy}>{bioBusy ? <><Loader2 size={18} className="spin" aria-hidden="true" />&nbsp;Enregistrement…</> : "Enregistrer"}</button>
                  <button type="button" className="btn secondary" onClick={() => { setEditBio(null); setBioMsg(null); }} disabled={bioBusy}>Annuler</button>
                </div>
              </div>
            )}
            {bioMsg && <div className={bioMsg.type} role={bioMsg.type === "error" ? "alert" : "status"}>{bioMsg.text}</div>}
          </div>
        </section>

        {d === null && (
          <div className="notice stack">
            <span><FilePen size={16} aria-hidden="true" /> Vous n&apos;avez pas encore déposé votre dossier. Il est nécessaire pour publier des annonces.</span>
            <Link href="/dossier-gp" className="btn">Déposer mon dossier</Link>
          </div>
        )}
        {d && (d.status === "pending" || d.status === "in_review") && (
          <div className="notice"><Clock size={16} aria-hidden="true" /> <strong>{GP_STATUS_LABEL[d.status]}</strong> : votre dossier est en cours d&apos;examen. Vous pourrez publier des annonces après validation.</div>
        )}
        {d?.status === "needs_info" && (
          <div className="error stack">
            <span><FilePen size={16} aria-hidden="true" /> <strong>Informations demandées :</strong> {d.admin_message}</span>
            <Link href="/dossier-gp" className="btn">Compléter mon dossier</Link>
          </div>
        )}
        {d?.status === "rejected" && (
          <div className="error"><XCircle size={16} aria-hidden="true" /> <strong>Dossier refusé.</strong> {d.admin_message}</div>
        )}

        {statsFailed && <p className="muted" style={{ margin: 0, textAlign: "center" }}>Statistiques momentanément indisponibles.</p>}
        {stats && (
          <div className="gp-strip" role="group" aria-label="Mes chiffres">
            <div><strong>{stats.trips_open}</strong><span>{tr("Annonces actives")}</span></div>
            <div><strong>{stats.clients}</strong><span>{tr("Clients")}</span></div>
            <div><strong>{stats.delivered}</strong><span>{tr("Colis livrés")}</span></div>
            <div><strong>{stats.rating_avg ? <>{stats.rating_avg}<Star size={14} fill="#f2a900" color="#f2a900" aria-hidden="true" /></> : "—"}</strong><span>{stats.reviews_count > 0 ? `${stats.reviews_count} ${tr("avis")}` : tr("Aucun avis")}</span></div>
          </div>
        )}

        {approved && (todo > 0 ? (
          <Link href="/missions" className="gp-todo-card">
            <span className="gp-todo-num">{todo}</span>
            <span><strong>{todo > 1 ? tr("demandes de colis à traiter") : tr("demande de colis à traiter")}</strong><small>{tr("Répondez sous 48 h, sinon elle est annulée automatiquement.")}</small></span>
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
        ) : (
          <div className="gp-ok"><BadgeCheck size={18} aria-hidden="true" /> {tr("Tout est à jour : aucune demande en attente.")}</div>
        ))}

        {next && (() => {
          const days = Math.round((new Date(next.flight_date + "T12:00:00").getTime() - Date.now()) / 86400000);
          const used = Math.max(0, Number(next.kg_total) - Number(next.kg_left));
          const pctUsed = next.kg_total ? Math.min(100, Math.round((used / Number(next.kg_total)) * 100)) : 0;
          return (
            <Link href={`/trajets/${next.id}`} className="card gp-next">
              <span className="muted">{tr("Prochain départ")} · {days <= 0 ? tr("aujourd'hui") : days === 1 ? tr("demain") : `${tr("dans")} ${days} ${tr("jours")}`}</span>
              <strong>{next.from_city} → {next.to_city}</strong>
              <span className="muted"><CalendarDays size={14} aria-hidden="true" /> {new Date(next.flight_date + "T12:00:00").toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" })}</span>
              <span className="perf-bar gp-fill" role="img" aria-label={`${used} kg réservés sur ${next.kg_total}`}><i style={{ width: `${pctUsed}%` }} /></span>
              <span className="row"><span className="muted">{used} / {Number(next.kg_total)} kg {tr("réservés")}</span><span className="price">{money(next.price_per_kg, next.currency)}/kg</span></span>
            </Link>
          );
        })()}

        <div className="gp-shortcuts">
          <Link href="/gp/trajets" className="card gp-short"><Plane size={26} aria-hidden="true" /><span>Mes voyages</span></Link>
          <Link href="/missions" className="card gp-short"><Package size={26} aria-hidden="true" /><span>Mes colis</span></Link>
          <Link href="/gp/clients" className="card gp-short"><Users size={26} aria-hidden="true" /><span>Mes clients</span></Link>
          <Link href="/gp/performances" className="card gp-short"><BarChart3 size={26} aria-hidden="true" /><span>Mes performances</span></Link>
        </div>

        {approved ? (
          <Link href="/publier" className="gp-publish"><Send size={26} aria-hidden="true" /><span><strong>Publier une annonce</strong><small>Proposer votre voyage</small></span></Link>
        ) : (
          <div className="gp-publish off" aria-disabled="true"><Send size={26} aria-hidden="true" /><span><strong>Publier une annonce</strong><small>Disponible après validation de votre compte</small></span></div>
        )}

        <div className="feed-head"><h2><span className="bar" aria-hidden="true" />Mes dernières annonces</h2><Link href="/gp/trajets" className="more">Voir tout →</Link></div>
        {trips.length === 0 && <div className="notice">Aucune annonce publiée pour l&apos;instant.</div>}
        {trips.map((t) => (
          <Link key={t.id} href={`/trajets/${t.id}`} className="card gp-trip">
            {t.trip_photos?.[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={tripPhotoUrl(t.trip_photos[0].path)} alt="" loading="lazy" />
            ) : (
              <span className="gp-trip-ph" aria-hidden="true"><Plane size={30} /></span>
            )}
            <span className="gp-trip-body">
              <strong>{t.from_city} → {t.to_city}</strong>
              <span className="muted"><CalendarDays size={14} aria-hidden="true" /> {new Date(t.flight_date + "T12:00:00").toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" })}</span>
              <span className="muted"><Weight size={14} aria-hidden="true" /> {t.kg_left} kg disponibles</span>
              <span className="price">{money(t.price_per_kg, t.currency)}/kg</span>
            </span>
            <span className={t.status === "open" ? "badge" : "badge-soft"}>{t.status === "open" ? "Active" : t.status === "closed" ? "Clôturée" : "Annulée"}</span>
          </Link>
        ))}
        <p className="muted" style={{ textAlign: "center", margin: 0 }}><MapPin size={14} aria-hidden="true" /> Maroc ↔ Sénégal</p>
      </main>
    </>
  );
}
