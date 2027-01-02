"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck, Bell, Camera, CalendarCheck, Heart, ChevronRight, CircleHelp, History, Info, LogOut, Package,
  PencilLine, Plane, Settings, ShieldCheck, Star, UserRound, ArrowLeftRight, Receipt } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useMyProfile } from "@/lib/useMyProfile";
import Avatar from "@/components/Avatar";
import PageBar from "@/components/PageBar";
import ConfirmDialog from "@/components/ConfirmDialog";
import { tr, loc } from "@/lib/i18n";

type Review = { id: string; rating: number; comment: string | null; created_at: string; author: { full_name: string } | null };

const monthYear = (iso: string) => new Date(iso).toLocaleDateString(loc(), { month: "long", year: "numeric" });

export default function Profil() {
  const { user, profile, error, loading } = useMyProfile();
  const [stats, setStats] = useState<{ sent: number; delivered: number } | null>(null);
  const [hasTrips, setHasTrips] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [confirmOut, setConfirmOut] = useState(false);
  const [outBusy, setOutBusy] = useState(false);

  const uid = user?.id;
  useEffect(() => {
    if (!uid) return;
    (async () => {
      const sb = supabase();
      void (async () => {
        const tr = await sb.from("trips").select("id", { count: "exact", head: true }).eq("traveler_id", uid);
        if (!tr.error && (tr.count ?? 0) > 0) setHasTrips(true);
      })();
      const [all, done, rev] = await Promise.all([
        sb.from("shipment_requests").select("id", { count: "exact", head: true }).eq("sender_id", uid),
        sb.from("shipment_requests").select("id", { count: "exact", head: true }).eq("sender_id", uid).in("status", ["delivered", "closed"]),
        sb.from("reviews").select("id, rating, comment, created_at, author:profiles!author_id(full_name)").eq("target_id", uid).order("created_at", { ascending: false }).limit(5),
      ]);
      if (!all.error && !done.error && all.count !== null && done.count !== null) setStats({ sent: all.count, delivered: done.count });
      if (!rev.error) setReviews((rev.data as unknown as Review[]) ?? []);
    })();
  }, [uid]);

  async function logout() {
    setOutBusy(true);
    await supabase().auth.signOut();
    window.location.assign("/");
  }

  if (loading) return <main className="muted">{tr("Chargement…")}</main>;
  if (error || !profile) return <main><div className="error" role="alert">{error ?? "Profil introuvable."}</div></main>;

  const isGp = profile.account_type === "gp";
  const isAdmin = profile.role === "admin";

  return (
    <>
    <PageBar title={tr("Mon profil")} right={<Link href="/parametres" className="icon-btn" aria-label={tr("Paramètres")}><Settings size={22} aria-hidden="true" /></Link>} />
    <main className="stack">
      <section className={`card profile-card${isGp ? " gp-prof" : ""}`}>
        <div className="pc-avatar">
          <Avatar path={profile.avatar_path} external={profile.avatar_url} size={112} name={profile.full_name} />
          <Link href="/profil/modifier" className="gp-camera" aria-label="Changer ma photo de profil"><Camera size={16} aria-hidden="true" /></Link>
        </div>
        <div className="pc-info">
        <h2 className="profile-name">{profile.full_name}</h2>
        {user?.email && <span className="muted">{user.email}</span>}
        {isAdmin ? (
          <span className="badge">{tr("Administrateur")}</span>
        ) : isGp ? (
          <span className={profile.verification === "approved" ? "badge" : "notice"}>
            {profile.verification === "approved" && <><BadgeCheck size={14} aria-hidden="true" /> {tr("GP vérifié")}</>}
            {profile.verification === "pending" && tr("Vérification en cours")}
            {profile.verification === "rejected" && tr("Vérification refusée")}
            {profile.verification === "none" && tr("Identité non vérifiée")}
          </span>
        ) : (
          <span className="badge client-badge">{tr("Client")}</span>
        )}
        {profile.bio ? (
          <p className="profile-bio">{profile.bio}</p>
        ) : (
          <Link href="/profil/modifier" className="inline-link">{tr("Ajouter une présentation")}</Link>
        )}
        {profile.created_at && !Number.isNaN(new Date(profile.created_at).getTime()) && <span className="muted">{tr("Membre depuis")} {monthYear(profile.created_at)}</span>}
        <div className="profile-actions">
          <Link href="/profil/modifier" className="btn"><PencilLine size={18} aria-hidden="true" />&nbsp;{tr("Modifier mon profil")}</Link>
          <Link href={`/profil/${profile.id}`} className="btn secondary">{tr("Voir mon profil public")}</Link>
        </div>
              </div>
      </section>

      {!isGp && (
        <section className="stats" aria-label="Mes chiffres">
          <div className="card stat"><strong>{stats?.sent ?? "–"}</strong><span className="muted">{tr("Colis envoyés")}</span></div>
          <div className="card stat"><strong>{stats?.delivered ?? "–"}</strong><span className="muted">{tr("Colis livrés")}</span></div>
          <div className="card stat">
            <strong>{profile.rating_avg ? Number(profile.rating_avg).toFixed(1) : "–"}</strong>
            <span className="muted">{profile.deliveries_count > 0 ? `${profile.deliveries_count} avis` : tr("Aucun avis")}</span>
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section className="stack">
          <h2>{tr("Avis reçus")}</h2>
          {reviews.map((r) => (
            <div key={r.id} className="card stack">
              <div className="row">
                <strong>{r.author?.full_name ?? "Utilisateur"}</strong>
                <span className="stars" aria-label={`${r.rating} sur 5`}><Star size={16} aria-hidden="true" fill="currentColor" /> {r.rating}/5</span>
              </div>
              {r.comment && <span>{r.comment}</span>}
            </div>
          ))}
        </section>
      )}

      {isGp && (
        <div className="profile-actions">
          <Link href="/profil/modifier" className="btn"><PencilLine size={18} aria-hidden="true" />&nbsp;{tr("Modifier mon profil")}</Link>
          <Link href={`/profil/${profile.id}`} className="btn secondary">{tr("Voir mon profil public")}</Link>
          {profile.verification !== "approved" && profile.verification !== "pending" && <Link href="/dossier-gp" className="btn secondary">{tr("Compléter mon dossier GP")}</Link>}
        </div>
      )}

      <nav className="menu card" aria-label="Menu du profil">
        {!isGp && <MenuItem href="/favoris" Icon={Heart} label="Mes favoris" />}
        <MenuItem href="/profil/modifier" Icon={UserRound} label="Modifier mes informations" />
        <MenuItem href="/mes-colis" Icon={Package} label="Mes colis" />
        {isGp && <MenuItem href="/dossier-gp" Icon={BadgeCheck} label="Mon dossier GP" />}
        {(isGp || hasTrips) && <MenuItem href="/missions" Icon={Plane} label="Mes missions GP" />}
        <MenuItem href="/reservations" Icon={CalendarCheck} label="Mes réservations" />
        <MenuItem href="/factures" Icon={Receipt} label="Mes factures" />
        <MenuItem href="/historique" Icon={History} label="Mon historique" />
        <MenuItem href="/notifications" Icon={Bell} label="Notifications" />
        <MenuItem href="/parametres" Icon={Settings} label="Paramètres" />
        <MenuItem href="/parametres#securite" Icon={ShieldCheck} label="Sécurité et confidentialité" />
        <MenuItem href="/aide" Icon={CircleHelp} label="Aide & Support" />
        <MenuItem href="/a-propos" Icon={Info} label="À propos de SAMA-GP" />
        {isAdmin && <MenuItem href="/admin" Icon={ShieldCheck} label="Espace administration" />}
        <MenuItem href="/connexion" Icon={ArrowLeftRight} label="Changer de compte" />
        <button type="button" className="menu-item danger" onClick={() => setConfirmOut(true)}>
          <LogOut size={22} aria-hidden="true" />
          <span>{tr("Déconnexion")}</span>
        </button>
      </nav>

      {confirmOut && (
        <ConfirmDialog
          title={tr("Se déconnecter ?")}
          text={tr("Vous devrez saisir à nouveau votre mot de passe pour revenir.")}
          confirmLabel={tr("Me déconnecter")}
          busy={outBusy}
          onConfirm={logout}
          onCancel={() => setConfirmOut(false)}
        />
      )}
    </main>
    </>
  );
}

function MenuItem({ href, Icon, label }: { href: string; Icon: typeof Bell; label: string }) {
  return (
    <Link href={href} className="menu-item">
      <Icon size={22} aria-hidden="true" />
      <span>{tr(label)}</span>
      <ChevronRight size={18} aria-hidden="true" className="menu-chev" />
    </Link>
  );
}
