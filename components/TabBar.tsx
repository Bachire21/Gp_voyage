"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { House, MessageCircle, Plane } from "lucide-react";
import { Package, PackagePlus, PlaneTakeoff, Search } from "lucide-react";
import { useSpace } from "@/lib/useSpace";
import { Fragment, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";
import { tr } from "@/lib/i18n";

type Tab = {
  href: string;
  label: string;
  Icon: typeof House;
  active: (p: string) => boolean;
  /** Message affiché dans la fenêtre de connexion si le visiteur n'est pas connecté. */
  needsLogin?: string;
};

const TABS: Tab[] = [
  { href: "/", label: "Accueil", Icon: House, active: (p) => p === "/" },
  { href: "/trajets", label: "Recherche", Icon: Search, active: (p) => p.startsWith("/trajets") },
  {
    href: "/mes-colis",
    label: "Mes colis",
    Icon: Package,
    active: (p) => p.startsWith("/mes-colis"),
    needsLogin: "Connectez-vous pour consulter et gérer vos colis.",
  },
  {
    href: "/messages",
    label: "Messages",
    Icon: MessageCircle,
    active: (p) => p.startsWith("/messages"),
    needsLogin: "Connectez-vous pour accéder à vos conversations.",
  },
];


// Barre du bas de l'espace Travailleur GP : différente de celle du client.
const GP_TABS: Tab[] = [
  { href: "/gp", label: "Accueil", Icon: House, active: (p) => p === "/gp" || p.startsWith("/gp/clients") || p.startsWith("/gp/performances") },
  { href: "/gp/trajets", label: "Annonces", Icon: Plane, active: (p) => p.startsWith("/gp/trajets") || p.startsWith("/publier") },
  { href: "/missions", label: "Mes colis", Icon: Package, active: (p) => p.startsWith("/missions") || p.startsWith("/mes-colis") },
  { href: "/messages", label: "Messages", Icon: MessageCircle, active: (p) => p.startsWith("/messages") },
];

// Bouton d'action central (en relief au milieu de la barre) : l'action principale de chaque espace.
type Fab = { href: string; label: string; short: string; Icon: typeof House };
const CLIENT_FAB: Fab = { href: "/envoyer", label: "Envoyer un colis", short: "Envoyer", Icon: PackagePlus };
const GP_FAB: Fab = { href: "/publier", label: "Publier une annonce", short: "Publier", Icon: PlaneTakeoff };

export default function TabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { guard, user } = useAuthGate();
  const { space } = useSpace();
  const tabs = space === "gp" ? GP_TABS : TABS;
  const fab = space === "gp" ? GP_FAB : CLIENT_FAB;
  const [unread, setUnread] = useState(0);
  const uid = user?.id;
  useEffect(() => {
    if (!uid) { setUnread(0); return; }
    supabase().rpc("unread_messages").then(({ data, error }: { data: number | null; error: unknown }) => setUnread(error ? 0 : Number(data ?? 0)));
  }, [uid, pathname]);

  async function onProtected(e: React.MouseEvent, tab: Tab) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (await guard(tab.needsLogin!)) router.push(tab.href);
  }

  return (
    <nav className="tabbar" aria-label={tr("Navigation principale")}>
      <div className="tabbar-inner">
        {tabs.map((tab, i) => {
          const current = tab.active(pathname);
          return (
            <Fragment key={tab.href}>
              {i === 2 && (
                <div className="tab-center">
                  <span className="tab-bump" aria-hidden="true" />
                  <span className="tab-fillet l" aria-hidden="true" />
                  <span className="tab-fillet r" aria-hidden="true" />
                  <Link href={fab.href} className="tab-fab" aria-label={tr(fab.label)} aria-current={pathname.startsWith(fab.href) ? "page" : undefined}>
                    <fab.Icon size={26} strokeWidth={2.2} aria-hidden="true" />
                  </Link>
                  <span className="tab-fab-label" data-on={pathname.startsWith(fab.href)}>{tr(fab.short)}</span>
                </div>
              )}
            <Link
              href={tab.href}
              className="tab"
              aria-current={current ? "page" : undefined}
              onClick={tab.needsLogin ? (e) => onProtected(e, tab) : undefined}
            >
              <span className="tab-icon">
                <tab.Icon size={24} strokeWidth={current ? 2.4 : 1.9} aria-hidden="true" />
                {tab.href === "/messages" && unread > 0 && <span className="icon-badge" aria-label={`${unread} message${unread > 1 ? "s" : ""} non lu${unread > 1 ? "s" : ""}`}>{unread > 9 ? "9+" : unread}</span>}
              </span>
              <span>{tr(tab.label)}</span>
            </Link>
            </Fragment>
          );
        })}
      </div>
    </nav>
  );
}
