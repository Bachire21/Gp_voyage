"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BadgeCheck, FileText, LayoutDashboard, LogOut, Megaphone, Menu, Package, Settings, ShieldAlert, ShieldCheck, Users, X } from "lucide-react";
import { useAuthGate } from "@/components/AuthGate";
import { fetchIsAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

type Item = { href?: string; label: string; Icon: typeof Users; exact?: boolean };
const NAV: Item[] = [
  { href: "/admin", label: "Tableau de bord", Icon: LayoutDashboard, exact: true },
  { href: "/admin/utilisateurs", label: "Utilisateurs", Icon: Users },
  { href: "/admin/gp", label: "Validation des comptes GP", Icon: BadgeCheck },
  { href: "/admin/annonces", label: "Annonces GP", Icon: Megaphone },
  { href: "/admin/demandes", label: "Demandes de colis", Icon: Package },
  { href: "/admin/reclamations", label: "Réclamations", Icon: ShieldAlert },
  { href: "/admin/contenu", label: "Gestion du contenu", Icon: FileText },
  { href: "/admin/parametres", label: "Paramètres", Icon: Settings },
];

// Espace Administration : accès réservé, distinct des espaces Client et Travailleur GP.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, ready } = useAuthGate();
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");
  const [open, setOpen] = useState(false);

  const uid = user?.id;
  const isLogin = pathname === "/admin/connexion";
  useEffect(() => {
    if (isLogin || !ready) return;
    if (!uid) {
      router.replace("/admin/connexion");
      return;
    }
    fetchIsAdmin(uid).then((a) => setState(a ? "ok" : "denied")).catch(() => setState("denied"));
  }, [ready, uid, router, isLogin]);

  useEffect(() => setOpen(false), [pathname]);

  // La page de connexion administrateur est publique (elle ne donne accès à rien sans le rôle admin).
  if (isLogin) return <>{children}</>;
  if (state === "loading") return <main className="muted" style={{ padding: 20 }}>Chargement…</main>;
  if (state === "denied") {
    return (
      <main className="stack" style={{ padding: 20, maxWidth: 480, margin: "0 auto" }}>
        <h1>Accès réservé</h1>
        <div className="error" role="alert">Cet espace est réservé aux administrateurs.</div>
        {user?.email && <p className="muted" style={{ margin: 0 }}>Compte connecté : {user.email}</p>}
        <Link href="/admin/connexion" className="btn">Me connecter avec un compte administrateur</Link>
        <Link href="/" className="btn secondary">Retour à l&apos;accueil</Link>
      </main>
    );
  }

  const nav = (
    <nav aria-label="Menu administration" className="admin-nav">
      {NAV.map(({ href, label, Icon, exact }) => {
        const current = href ? (exact ? pathname === href : pathname.startsWith(href)) : false;
        return href ? (
          <Link key={label} href={href} className="admin-item" aria-current={current ? "page" : undefined}>
            <Icon size={20} aria-hidden="true" /> <span>{label}</span>
          </Link>
        ) : (
          <span key={label} className="admin-item soon" aria-disabled="true">
            <Icon size={20} aria-hidden="true" /> <span>{label}</span> <small>Bientôt</small>
          </span>
        );
      })}
      <button
        type="button"
        className="admin-item"
        onClick={async () => {
          await supabase().auth.signOut();
          window.location.assign("/admin/connexion");
        }}
      >
        <LogOut size={20} aria-hidden="true" /> <span>Déconnexion</span>
      </button>
    </nav>
  );

  return (
    <div className="admin">
      <header className="admin-top">
        <button type="button" className="admin-burger" aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
        </button>
        <span className="admin-brand"><ShieldCheck size={34} aria-hidden="true" /><span><strong>GP VOYAGE</strong><small>Administration</small></span></span>
      </header>
      <aside className="admin-side" data-open={open}>{nav}</aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="admin-main">{children}</div>
    </div>
  );
}
