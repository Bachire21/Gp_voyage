"use client";

import TopMenus from "@/components/admin/TopMenus";
import BrandMark from "@/components/BrandMark";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BadgeCheck, CalendarDays, FileText, LayoutDashboard, LogOut, Megaphone, Menu, Package, LifeBuoy, Settings, ShieldAlert, ShieldCheck, Users, X } from "lucide-react";
import { useAuthGate } from "@/components/AuthGate";
import { fetchIsAdmin, rpcAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";

type Item = { href: string; label: string; Icon: typeof Users; exact?: boolean; badge?: "gp" | "reports" };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Pilotage", items: [{ href: "/admin", label: "Tableau de bord", Icon: LayoutDashboard, exact: true }] },
  { title: "Comptes", items: [
    { href: "/admin/utilisateurs", label: "Utilisateurs", Icon: Users },
    { href: "/admin/gp", label: "Validation GP", Icon: BadgeCheck, badge: "gp" },
    { href: "/admin/annonces", label: "Annonces GP", Icon: Megaphone },
  ] },
  { title: "Opérations", items: [
    { href: "/admin/demandes", label: "Demandes de colis", Icon: Package },
    { href: "/admin/reclamations", label: "Réclamations", Icon: ShieldAlert, badge: "reports" },
  ] },
  { title: "Plateforme", items: [
    { href: "/admin/evenements", label: "Événements", Icon: CalendarDays },
    { href: "/admin/contenu", label: "Gestion du contenu", Icon: FileText },
    { href: "/admin/parametres", label: "Paramètres", Icon: Settings },
    { href: "/admin/aide", label: "Aide et à propos", Icon: LifeBuoy },
  ] },
];
const ALL = GROUPS.flatMap((g) => g.items);

// Espace Administration : accès réservé, distinct des espaces Client et Travailleur GP.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, ready } = useAuthGate();
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState<{ gp: number; reports: number }>({ gp: 0, reports: 0 });
  const [me, setMe] = useState<string>("");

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

  // Pastilles « à traiter » : chiffres réels de la base, rechargés à chaque changement de page.
  useEffect(() => {
    if (state !== "ok") return;
    Promise.all([rpcAdmin<{ gp_pending: number; gp_in_review: number; gp_needs_info: number }>("admin_dashboard"), rpcAdmin<{ reports_open: number }>("admin_activity")])
      .then(([d, a]) => setCounts({ gp: d.gp_pending + d.gp_in_review + d.gp_needs_info, reports: a.reports_open ?? 0 }))
      .catch(() => setCounts({ gp: 0, reports: 0 }));
  }, [state, pathname]);
  useEffect(() => {
    if (state !== "ok" || !uid) return;
    supabase().from("profiles").select("full_name").eq("id", uid).maybeSingle().then(({ data }: { data: { full_name: string } | null }) => setMe(data?.full_name ?? ""));
  }, [state, uid]);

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

  const current = ALL.find((i) => (i.exact ? pathname === i.href : pathname.startsWith(i.href)));
  const initial = (me || user?.email || "A").trim().charAt(0).toUpperCase();

  const nav = (
    <nav aria-label="Menu administration" className="admin-nav">
      {GROUPS.map((g) => (
        <div key={g.title} className="admin-group">
          <span className="admin-group-title">{g.title}</span>
          {g.items.map(({ href, label, Icon, exact, badge }) => {
            const on = exact ? pathname === href : pathname.startsWith(href);
            const n = badge ? counts[badge] : 0;
            return (
              <Link key={href} href={href} className="admin-item" aria-current={on ? "page" : undefined}>
                <Icon size={19} aria-hidden="true" /> <span>{label}</span>
                {n > 0 && <b className="admin-count" aria-label={`${n} à traiter`}>{n > 99 ? "99+" : n}</b>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="admin">
      <header className="admin-top">
        <button type="button" className="admin-burger" aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
        </button>
        <span className="admin-top-logo" aria-hidden="true"><BrandMark size={32} /></span>
        <span className="admin-crumb"><span className="crumb-root">Administration<span aria-hidden="true"> / </span></span><strong>{current?.label ?? ""}</strong></span>
        <span className="admin-top-right">
          <Link href="/" className="admin-site" target="_blank" rel="noopener">Voir le site</Link>
          <TopMenus gpCount={counts.gp} reportCount={counts.reports} name={me} email={user?.email ?? ""} initial={initial} pathname={pathname} />
        </span>
      </header>
      <aside className="admin-side" data-open={open}>
        <div className="admin-brandbox"><BrandMark size={40} /><span><strong>SAMA-GP</strong><small>Administration</small></span><button type="button" className="admin-close" aria-label="Fermer le menu" onClick={() => setOpen(false)}><X size={22} aria-hidden="true" /></button></div>
        {nav}
        <div className="admin-foot">
          <div className="admin-who"><span className="admin-avatar" aria-hidden="true">{initial}</span><span><strong>{me || "Administrateur"}</strong><small>{user?.email ?? ""}</small></span></div>
          <button type="button" className="admin-logout" onClick={async () => { await supabase().auth.signOut(); window.location.assign("/admin/connexion"); }}>
            <LogOut size={18} aria-hidden="true" /> Déconnexion
          </button>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="admin-main">{children}</div>
    </div>
  );
}
