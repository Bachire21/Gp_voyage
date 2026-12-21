"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { House, MessageCircle, Plane, Send, User } from "lucide-react";
import { Package, Search } from "lucide-react";
import { useSpace } from "@/lib/useSpace";
import { useAuthGate } from "@/components/AuthGate";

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
  {
    href: "/profil",
    label: "Profil",
    Icon: User,
    active: (p) =>
      ["/profil", "/connexion", "/inscription", "/verification", "/admin", "/parametres", "/reservations", "/historique", "/notifications", "/aide", "/a-propos"].some(
        (x) => p.startsWith(x)
      ),
  },
];

const PROFIL_PATHS = ["/profil", "/connexion", "/inscription", "/verification", "/dossier-gp", "/admin", "/parametres", "/reservations", "/historique", "/notifications", "/aide", "/a-propos"];

// Barre du bas de l'espace Travailleur GP : différente de celle du client.
const GP_TABS: Tab[] = [
  { href: "/gp", label: "Accueil", Icon: House, active: (p) => p === "/gp" },
  { href: "/gp/trajets", label: "Mes trajets", Icon: Plane, active: (p) => p.startsWith("/gp/trajets") || p.startsWith("/publier") },
  { href: "/missions", label: "Missions", Icon: Send, active: (p) => p.startsWith("/missions") || p.startsWith("/mes-colis") },
  { href: "/messages", label: "Messages", Icon: MessageCircle, active: (p) => p.startsWith("/messages") },
  { href: "/profil", label: "Profil", Icon: User, active: (p) => PROFIL_PATHS.some((x) => p.startsWith(x)) },
];

export default function TabBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { guard, user } = useAuthGate();
  const { space } = useSpace();
  const tabs = space === "gp" ? GP_TABS : TABS;

  async function onProtected(e: React.MouseEvent, tab: Tab) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (await guard(tab.needsLogin!)) router.push(tab.href);
  }

  return (
    <nav className="tabbar" aria-label="Navigation principale">
      <div className="tabbar-inner">
        {tabs.map((tab) => {
          const current = tab.active(pathname);
          return (
            <Link
              key={tab.href}
              href={tab.href === "/profil" && !user ? "/connexion" : tab.href}
              className="tab"
              aria-current={current ? "page" : undefined}
              onClick={tab.needsLogin ? (e) => onProtected(e, tab) : undefined}
            >
              <tab.Icon size={24} strokeWidth={current ? 2.4 : 1.9} aria-hidden="true" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
