"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, ExternalLink, Info, Languages, LifeBuoy, LogOut, Moon, Settings, ShieldAlert, Sun, BadgeCheck } from "lucide-react";
import { GP_KIND_LABEL, GP_STATUS_LABEL, GpListItem, rpcAdmin } from "@/lib/admin";
import { ago } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { usePrefs } from "@/components/Prefs";
import { LANGS } from "@/lib/i18n";

type Rep = { id: string; reason: string; created_at: string };
const TODO = ["pending", "in_review", "needs_info"];

// Barre du haut de l'administration : notifications « à traiter » (dossiers GP, réclamations) et menu du profil.
export default function TopMenus({ gpCount, reportCount, name, email, initial, pathname }: { gpCount: number; reportCount: number; name: string; email: string; initial: string; pathname: string }) {
  const [panel, setPanel] = useState<null | "bell" | "me">(null);
  const [gps, setGps] = useState<GpListItem[] | null>(null);
  const [reps, setReps] = useState<Rep[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { theme, lang, setTheme, setLang } = usePrefs();
  const ref = useRef<HTMLDivElement>(null);
  const total = gpCount + reportCount;
  const isDark = typeof document !== "undefined" ? document.documentElement.dataset.theme === "dark" : theme === "dark";

  useEffect(() => setPanel(null), [pathname]);
  useEffect(() => {
    if (!panel) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPanel(null);
    const out = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setPanel(null); };
    document.addEventListener("keydown", esc); document.addEventListener("mousedown", out);
    return () => { document.removeEventListener("keydown", esc); document.removeEventListener("mousedown", out); };
  }, [panel]);

  // Liste détaillée chargée à l'ouverture de la cloche : toujours les données du moment.
  useEffect(() => {
    if (panel !== "bell") return;
    setFailed(false);
    rpcAdmin<GpListItem[]>("admin_gp_list").then((l) => setGps(l.filter((g) => TODO.includes(g.status)).sort((a, b) => a.submitted_at.localeCompare(b.submitted_at)))).catch(() => setFailed(true));
    supabase().from("reports").select("id, reason, created_at").eq("status", "open").order("created_at").limit(5).then(({ data, error }: { data: Rep[] | null; error: unknown }) => { if (error) setFailed(true); else setReps(data ?? []); });
  }, [panel, gpCount, reportCount]);

  return (
    <div className="tm" ref={ref}>
      <button type="button" className="tm-btn" aria-label={`Notifications${total ? ` : ${total} à traiter` : ""}`} aria-expanded={panel === "bell"} onClick={() => setPanel(panel === "bell" ? null : "bell")}>
        <Bell size={21} aria-hidden="true" />
        {total > 0 && <b className="tm-badge">{total > 99 ? "99+" : total}</b>}
      </button>
      <button type="button" className="admin-avatar tm-me" aria-label="Mon profil" aria-expanded={panel === "me"} onClick={() => setPanel(panel === "me" ? null : "me")}>{initial}</button>

      {panel === "bell" && (
        <div className="tm-panel" role="dialog" aria-label="À traiter">
          <div className="tm-head"><strong>À traiter</strong><span className="muted">{total > 0 ? `${total} élément${total > 1 ? "s" : ""}` : "Rien en attente"}</span></div>
          {failed && <div className="error" role="alert">Impossible de charger la liste.</div>}
          {!failed && (gps === null || reps === null) && <span className="muted tm-pad">Chargement…</span>}
          {gps && gps.length > 0 && (
            <div className="tm-sec">
              <span className="tm-title"><BadgeCheck size={14} aria-hidden="true" /> Dossiers GP à valider ({gpCount})</span>
              {gps.slice(0, 5).map((g) => (
                <Link key={g.user_id} href={`/admin/gp/${g.user_id}`} className="tm-row">
                  <span><strong>{g.full_name}</strong><small>{GP_KIND_LABEL[g.kind] ?? g.kind}{g.city ? ` · ${g.city}` : ""} · {ago(g.submitted_at)}</small></span>
                  <em className={`tm-pill ${g.status}`}>{GP_STATUS_LABEL[g.status]}</em>
                </Link>
              ))}
              <Link href="/admin/gp" className="tm-all">Voir tous les dossiers →</Link>
            </div>
          )}
          {reps && reps.length > 0 && (
            <div className="tm-sec">
              <span className="tm-title"><ShieldAlert size={14} aria-hidden="true" /> Réclamations ouvertes ({reportCount})</span>
              {reps.map((r) => (
                <Link key={r.id} href="/admin/reclamations" className="tm-row">
                  <span><strong>{r.reason.length > 60 ? `${r.reason.slice(0, 60)}…` : r.reason}</strong><small>{ago(r.created_at)}</small></span>
                </Link>
              ))}
              <Link href="/admin/reclamations" className="tm-all">Voir toutes les réclamations →</Link>
            </div>
          )}
          {!failed && gps && reps && gps.length === 0 && reps.length === 0 && <div className="tm-empty"><BadgeCheck size={26} aria-hidden="true" /><span>Tout est à jour.</span></div>}
        </div>
      )}

      {panel === "me" && (
        <div className="tm-panel tm-panel-me" role="dialog" aria-label="Mon profil">
          <div className="tm-who"><span className="admin-avatar" aria-hidden="true">{initial}</span><span><strong>{name || "Administrateur"}</strong><small>{email}</small></span></div>
          <Link href="/admin/parametres" className="tm-link"><Settings size={18} aria-hidden="true" /> Paramètres</Link>
          <Link href="/admin/aide" className="tm-link"><LifeBuoy size={18} aria-hidden="true" /> Besoin d&apos;aide ?</Link>
          <Link href="/admin/aide#apropos" className="tm-link"><Info size={18} aria-hidden="true" /> À propos de SAMA-GP</Link>
          <a href="/" target="_blank" rel="noopener" className="tm-link"><ExternalLink size={18} aria-hidden="true" /> Voir le site</a>
          <button type="button" className="tm-link" onClick={() => setTheme(isDark ? "light" : "dark")}>
            {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />} {isDark ? "Passer en thème clair" : "Passer en thème sombre"}
          </button>
          <div className="tm-langs" role="radiogroup" aria-label="Langue">
            <Languages size={18} aria-hidden="true" />
            {LANGS.map((x) => (
              <button key={x.code} type="button" role="radio" aria-checked={lang === x.code} lang={x.code} className={lang === x.code ? "on" : ""} onClick={() => setLang(x.code)}>{x.label}</button>
            ))}
          </div>
          <button type="button" className="tm-link tm-out" onClick={async () => { await supabase().auth.signOut(); window.location.assign("/admin/connexion"); }}><LogOut size={18} aria-hidden="true" /> Déconnexion</button>
        </div>
      )}
    </div>
  );
}
