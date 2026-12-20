"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, ChevronRight, Plane, Search, User as UserIcon } from "lucide-react";
import HeroBanner from "@/components/HeroBanner";
import { FlagMA, FlagSN } from "@/components/Flags";
import { Notif, NotifPrefs, fetchNotifs } from "@/lib/notifications";
import { useAuthGate } from "@/components/AuthGate";

export default function Header() {
  const { user, guard } = useAuthGate();
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[] | null>(null);
  const [prefs, setPrefs] = useState<NotifPrefs | null>(null);
  const [failed, setFailed] = useState(false);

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
          <Link href="/" className="brand" aria-label="GP VOYAGE, Maroc et Sénégal, accueil">
            <span className="brand-mark" aria-hidden="true"><Plane size={26} /></span>
            <span className="brand-text">
              <span className="brand-name">GP VOYAGE</span>
              <span className="brand-sub">Maroc ↔ Sénégal <FlagMA /><FlagSN /></span>
            </span>
          </Link>
          <div className="header-actions">
            <Link href="/trajets" className="icon-btn" aria-label="Rechercher un voyageur">
              <Search size={22} aria-hidden="true" />
            </Link>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleBell}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-label={toHandle > 0 ? `Notifications, ${toHandle} à traiter` : "Notifications"}
            >
              <Bell size={22} aria-hidden="true" />
              {toHandle > 0 && (
                <span className="icon-badge" aria-hidden="true">{toHandle > 9 ? "9+" : toHandle}</span>
              )}
            </button>
            <Link href={user ? "/profil" : "/connexion"} className="icon-btn" aria-label={user ? "Mon profil" : "Profil : se connecter"}>
              <UserIcon size={22} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <HeroBanner />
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
                <Link key={n.id} href={n.href} className="notif-item" onClick={() => setOpen(false)}>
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
