"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useAuthGate } from "@/components/AuthGate";
import { Notif, NotifPrefs, fetchNotifs, markRead } from "@/lib/notifications";

export default function Notifications() {
  const router = useRouter();
  const { user, ready } = useAuthGate();
  const [data, setData] = useState<{ notifs: Notif[]; prefs: NotifPrefs } | null>(null);
  const [failed, setFailed] = useState(false);

  const uid = user?.id;
  useEffect(() => {
    if (!ready) return;
    if (!uid) {
      router.replace("/connexion");
      return;
    }
    fetchNotifs(uid)
      .then((d) => {
        setData(d);
        markRead(d.notifs.filter((n) => n.actionable).map((n) => n.id));
      })
      .catch(() => setFailed(true));
  }, [ready, uid, router]);

  return (
    <main className="stack">
      <Link href="/profil" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <h1>Notifications</h1>
      {failed && <div className="error" role="alert">Impossible de charger les notifications pour le moment.</div>}
      {!failed && !data && <span className="muted">Chargement…</span>}
      {data && !data.prefs.enabled && (
        <div className="notice">Les notifications sont désactivées. <Link href="/parametres#notifications" className="inline-link">Les réactiver dans les paramètres</Link></div>
      )}
      {data?.prefs.enabled && data.notifs.length === 0 && <div className="notice">Aucune notification pour le moment.</div>}
      {data?.prefs.enabled && data.notifs.length > 0 && (
        <div className="menu card">
          {data.notifs.map((n) => (
            <Link key={n.id} href={n.href} className="menu-item">
              <span className="notif-dot" data-on={n.actionable} aria-hidden="true" />
              <span className="notif-body">
                <span className="notif-title">{n.title}</span>
                <span className="notif-detail">{n.detail}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" className="menu-chev" />
            </Link>
          ))}
        </div>
      )}
      <p className="muted">Chaque notification correspond à un événement réel de vos colis. Les e-mails et notifications sur le téléphone ne sont pas encore disponibles.</p>
    </main>
  );
}
