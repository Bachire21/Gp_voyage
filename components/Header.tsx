"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, ChevronRight, Search, User as UserIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";

type RequestRow = {
  id: string;
  status: string;
  weight_kg: number;
  sender_id: string;
  trips: { from_city: string; to_city: string; traveler_id: string } | null;
};

type Notif = { id: string; href: string; title: string; detail: string; actionable: boolean };

const SENDER_TEXT: Record<string, string> = {
  accepted: "Votre demande a été acceptée",
  refused: "Votre demande a été refusée",
  delivered: "Votre colis a été livré",
};

function buildNotifs(rows: RequestRow[], uid: string): Notif[] {
  const out: Notif[] = [];
  for (const r of rows) {
    const route = r.trips ? `${r.trips.from_city} → ${r.trips.to_city}` : "Colis";
    const detail = `${route} · ${r.weight_kg} kg`;
    if (r.trips?.traveler_id === uid && r.status === "pending") {
      out.push({ id: r.id, href: `/mes-colis/${r.id}`, title: "Nouvelle demande à traiter", detail, actionable: true });
    } else if (r.sender_id === uid && SENDER_TEXT[r.status]) {
      out.push({ id: r.id, href: `/mes-colis/${r.id}`, title: SENDER_TEXT[r.status], detail, actionable: false });
    }
  }
  return out.slice(0, 10);
}

export default function Header() {
  const { user, guard } = useAuthGate();
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<Notif[] | null>(null);
  const [failed, setFailed] = useState(false);

  const uid = user?.id ?? null;

  const load = useCallback(async () => {
    if (!uid) {
      setNotifs(null);
      return;
    }
    const { data, error } = await supabase()
      .from("shipment_requests")
      .select("id, status, weight_kg, sender_id, trips(from_city, to_city, traveler_id)")
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setNotifs(buildNotifs((data as unknown as RequestRow[]) ?? [], uid));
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

  const toHandle = notifs?.filter((n) => n.actionable).length ?? 0;

  return (
    <>
      <header className="app-header">
        <div className="topbar">
          <Link href="/" className="brand" aria-label="GP VOYAGE, Maroc et Sénégal, accueil">
            <span className="brand-mark" aria-hidden="true">GP</span>
            <span className="brand-text">
              <span className="brand-name">GP VOYAGE</span>
              <span className="brand-sub">Maroc ↔ Sénégal</span>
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
            <Link href="/connexion" className="icon-btn" aria-label={user ? "Mon profil" : "Profil : se connecter"}>
              <UserIcon size={22} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="welcome">
          <h1>Bienvenue sur GP Voyage</h1>
          <p>Découvrez les annonces des voyageurs et trouvez un GP pour votre colis.</p>
        </div>
      </header>

      {open && (
        <>
          <div className="scrim" onClick={() => setOpen(false)} />
          <div className="notif-panel" role="dialog" aria-label="Notifications">
            <div className="notif-head">Notifications</div>
            {failed && <div className="notif-empty">Impossible de charger les notifications pour le moment.</div>}
            {!failed && notifs === null && <div className="notif-empty">Chargement…</div>}
            {!failed && notifs?.length === 0 && (
              <div className="notif-empty">Aucune notification pour le moment.</div>
            )}
            {!failed &&
              notifs?.map((n) => (
                <Link key={n.id} href={n.href} className="notif-item" onClick={() => setOpen(false)}>
                  <span className="notif-dot" data-on={n.actionable} aria-hidden="true" />
                  <span className="notif-body">
                    <span className="notif-title">{n.title}</span>
                    <span className="notif-detail">{n.detail}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
              ))}
          </div>
        </>
      )}
    </>
  );
}
