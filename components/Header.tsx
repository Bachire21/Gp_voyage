"use client";

import EventBanner from "@/components/EventBanner";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, ChevronRight, Settings, User as UserIcon } from "lucide-react";
import HeaderPrefs from "@/components/HeaderPrefs";
import BrandMark from "@/components/BrandMark";
import Avatar from "@/components/Avatar";
import { supabase } from "@/lib/supabase";
import { Notif, NotifPrefs, fetchNotifs, markRead } from "@/lib/notifications";
import { useAuthGate } from "@/components/AuthGate";
import { tr } from "@/lib/i18n";

export default function Header({ gp = false }: { gp?: boolean }) {
  const { user, guard } = useAuthGate();
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[] | null>(null);
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  const [failed, setFailed] = useState(false);
  const [me, setMe] = useState<{ avatar_path: string | null; avatar_url: string | null; full_name: string } | null>(null);

  const uid = user?.id ?? null;

  const load = useCallback(async () => {
    if (!uid) {
      setNotifs(null);
      return;
    }
    try {
      const r = await fetchNotifs(uid);
      setFailed(false);
      setNotifs(r.notifs);
      setPrefs(r.prefs);
    } catch {
      setFailed(true);
    }
  }, [uid]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!uid) { setMe(null); return; }
    supabase().from("profiles").select("avatar_path, avatar_url, full_name").eq("id", uid).maybeSingle().then(({ data }: { data: typeof me }) => setMe(data));
  }, [uid]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function toggleBell() {
    if (open) {
      setOpen(false);
      return;
    }
    if (!(await guard("Connectez-vous pour consulter vos notifications."))) return;
    setOpen(true);
    load();
  }

  const toHandle = prefs?.enabled === false ? 0 : notifs?.filter((n) => n.actionable).length ?? 0;

  return (
    <>
      <header className="app-header">
        <div className="topbar">
          <Link href="/" className="brand" aria-label="SAMA-GP, Maroc et Sénégal, accueil">
            <BrandMark size={46} />
            <span className="brand-text">
              <span className="brand-name">SAMA-GP</span>
              <span className="brand-sub">Maroc ↔ Sénégal</span>
            </span>
          </Link>
          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={toggleBell}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-label={toHandle > 0 ? `Notifications, ${toHandle} non lue${toHandle > 1 ? "s" : ""}` : tr("Notifications")}
            >
              <Bell size={22} aria-hidden="true" />
              {toHandle > 0 && (
                <span className="icon-badge" aria-hidden="true">{toHandle > 9 ? "9+" : toHandle}</span>
              )}
            </button>
            <HeaderPrefs />
            {gp ? (
              <Link href="/parametres" className="icon-btn" aria-label="Paramètres"><Settings size={22} aria-hidden="true" /></Link>
            ) : (
              <Link href={user ? "/profil" : "/connexion"} className="icon-btn avatar-btn" aria-label={user ? "Mon profil" : "Profil : se connecter"}>
                {user && me ? <Avatar path={me.avatar_path} external={me.avatar_url} size={40} name={me.full_name} /> : <UserIcon size={22} aria-hidden="true" />}
              </Link>
            )}
          </div>
        </div>
        <EventBanner audience={gp ? "gp" : "client"} />
      </header>

      {open && (
        <>
          <div className="scrim" onClick={() => setOpen(false)} />
          <div className="notif-panel" role="dialog" aria-label="Notifications">
            <div className="notif-head">Notifications</div>
            {failed && <div className="notif-empty">Impossible de charger les notifications pour le moment.</div>}
            {!failed && notifs === null && <div className="notif-empty">Chargement…</div>}
            {!failed && prefs?.enabled === false && (
              <div className="notif-empty">Les notifications sont désactivées. <Link href="/parametres#notifications" onClick={() => setOpen(false)} className="inline-link">Modifier</Link></div>
            )}
            {!failed && prefs?.enabled !== false && notifs?.length === 0 && (
              <div className="notif-empty">Aucune notification pour le moment.</div>
            )}
            {!failed &&
              prefs?.enabled !== false && notifs?.map((n) => (
                <Link key={n.id} href={n.href} className="notif-item" onClick={() => { setOpen(false); if (n.actionable) { markRead([n.id]).then(load); } }}>
                  <span className="notif-dot" data-on={n.actionable} aria-hidden="true" />
                  <span className="notif-body">
                    <span className="notif-title">{n.title}</span>
                    <span className="notif-detail">{n.detail}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
              ))}
            {!failed && prefs?.enabled !== false && (
              <Link href="/notifications" className="notif-all" onClick={() => setOpen(false)}>Voir toutes les notifications</Link>
            )}
          </div>
        </>
      )}
    </>
  );
}
