"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, BadgeCheck, CalendarDays, FileText, Flag, MapPin, Share2, Star, Truck, UserRound, Send } from "lucide-react";
import Avatar from "@/components/Avatar";
import ReportTripDialog from "@/components/ReportTripDialog";
import { useAuthGate } from "@/components/AuthGate";
import { money } from "@/lib/format";
import { setSaved, shareTrip } from "@/lib/tripActions";
import { tripPhotoUrl } from "@/lib/trips";
import { tr, loc } from "@/lib/i18n";

export type Post = {
  id: string;
  traveler_id: string;
  from_city: string;
  to_city: string;
  flight_date: string;
  kg_left: number;
  price_per_kg: number;
  doc_price?: number | null;
  currency: string;
  pickup_notes: string | null;
  created_at: string;
  trip_photos: { path: string }[] | null;
  profiles: { full_name: string; verification: string; avatar_path: string | null; avatar_url: string | null; rating_avg: number | null; deliveries_count: number } | null;
};

// Annonce de trajet : photo, prix, profil du GP et actions (enregistrer, partager, signaler).
export default function TripPost({ post, saved, onSavedChange }: { post: Post; saved: boolean; onSavedChange: (id: string, v: boolean) => void }) {
  const router = useRouter();
  const { user, guard } = useAuthGate();
  const [report, setReport] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const p = post.profiles;
  const photo = post.trip_photos?.[0];
  const title = `${post.from_city} → ${post.to_city}`;

  function flash(type: "ok" | "error", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }

  async function save() {
    if (!(await guard("Connectez-vous pour enregistrer des annonces."))) return;
    if (!user || busy) return;
    setBusy(true);
    try {
      await setSaved(user.id, post.id, !saved);
      onSavedChange(post.id, !saved); // l'état change seulement après la réponse du serveur
      flash("ok", saved ? "Annonce retirée de vos enregistrements." : "Annonce enregistrée.");
    } catch (e) {
      flash("error", (e as Error).message || "Action impossible pour le moment.");
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    try {
      const r = await shareTrip(post.id, `SAMA-GP · ${title}`);
      if (r === "copied") flash("ok", "Lien copié.");
    } catch {
      flash("error", "Partage impossible sur cet appareil.");
    }
  }
  async function openReport() {
    if (await guard("Connectez-vous pour signaler une annonce.")) setReport(true);
  }
  async function send() {
    if (await guard("Connectez-vous ou créez un compte pour envoyer un colis.")) router.push(`/envoyer?trip=${post.id}`);
  }

  return (
    <article className="card tpost">
      <div className="tpost-author">
        <Avatar path={p?.avatar_path} external={p?.avatar_url} size={52} name={p?.full_name} />
        <div className="tpost-who">
          <strong>{p?.full_name ?? "Voyageur"}
            {p?.verification === "approved" && <BadgeCheck size={18} className="verified" aria-label="Identité vérifiée" />}
          </strong>
          {p?.rating_avg ? (
            <span className="muted"><Star size={14} fill="#f2a900" color="#f2a900" aria-hidden="true" /> {p.rating_avg} ({p.deliveries_count} avis)</span>
          ) : (
            <span className="muted">Nouveau voyageur</span>
          )}
        </div>
      </div>
      <ul className="tpost-facts">
        <li><MapPin size={18} aria-hidden="true" /><b>{post.from_city} → {post.to_city}</b></li>
        <li><CalendarDays size={18} aria-hidden="true" /><span>Départ : {new Date(post.flight_date + "T12:00:00").toLocaleDateString(loc(), { day: "numeric", month: "short", year: "numeric" })} <span className="muted">· Places : {post.kg_left} kg</span></span></li>
      </ul>
      <Link href={`/trajets/${post.id}`} className="tpost-media" aria-label={`Voir l'annonce ${title}`}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={tripPhotoUrl(photo.path)} alt={`Photo de l'annonce ${title}`} loading="lazy" />
        ) : (
          <span className="tpost-nophoto" aria-hidden="true"><Truck size={40} /></span>
        )}
        <span className="tpost-price">{money(post.price_per_kg, post.currency)}/kg</span>
      </Link>
      {post.doc_price ? <span className="doc-chip"><FileText size={14} aria-hidden="true" /> {tr("Documents")} : {money(post.doc_price, post.currency)} / doc.</span> : null}
      {post.pickup_notes && <p className="post-notes">{post.pickup_notes}</p>}
      {p?.verification === "approved" && (
        <div className="tpost-badges"><span className="badge"><BadgeCheck size={14} aria-hidden="true" /> GP vérifié</span></div>
      )}
      <div className="tpost-btns">
        <Link href={`/profil/${post.traveler_id}`} className="btn secondary"><UserRound size={18} aria-hidden="true" />&nbsp;Voir le profil</Link>
        <button type="button" className="btn" onClick={send}><Send size={18} aria-hidden="true" />&nbsp;Envoyer un colis</button>
      </div>
      <div className="tpost-actions" role="group" aria-label="Actions sur l'annonce">
        <button type="button" onClick={save} aria-pressed={saved} disabled={busy}><Bookmark size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" /> {saved ? "Enregistrée" : "Enregistrer"}</button>
        <button type="button" onClick={share}><Share2 size={18} aria-hidden="true" /> Partager</button>
        <button type="button" onClick={openReport}><Flag size={18} aria-hidden="true" /> Signaler</button>
      </div>
      {toast && <div className={toast.type === "ok" ? "ok" : "error"} role="status">{toast.text}</div>}
      {report && <ReportTripDialog tripId={post.id} onClose={() => setReport(false)} />}
    </article>
  );
}
