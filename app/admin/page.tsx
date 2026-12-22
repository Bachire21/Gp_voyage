"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, BarChart3, ChevronRight, Megaphone, Package, ShieldAlert, ShieldCheck, TrendingDown, TrendingUp, UserPlus, Users, XCircle } from "lucide-react";
import { Dashboard, rpcAdmin } from "@/lib/admin";
import { ago } from "@/lib/format";

type Day = { day: string; users: number; trips: number; requests: number };
type Week = Record<"users" | "users_prev" | "trips" | "trips_prev" | "requests" | "requests_prev" | "gp_validated" | "gp_validated_prev", number>;
type Recent = { kind: string; who: string | null; at: string; user_id: string };
type Activity = { days: Day[]; week: Week; recent: Recent[]; reports_open: number };

const SERIES = { users: "Inscriptions", trips: "Annonces", requests: "Demandes" } as const;
type SeriesKey = keyof typeof SERIES;

// Variation par rapport aux 7 jours précédents : seulement si la base permet de la calculer.
function Trend({ now, prev }: { now: number; prev: number }) {
  if (prev === 0) return <span className="trend flat">{now === 0 ? "Aucune activité (7 j)" : `${now} sur 7 j`}</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  const up = pct >= 0;
  return <span className={up ? "trend up" : "trend down"}>{up ? <TrendingUp size={14} aria-hidden="true" /> : <TrendingDown size={14} aria-hidden="true" />} {up ? "+" : ""}{pct} % <small>vs 7 j préc.</small></span>;
}

function Chart({ days, k }: { days: Day[]; k: SeriesKey }) {
  const W = 320, H = 130, P = 22;
  const vals = days.map((d) => d[k]);
  const max = Math.max(1, ...vals);
  const x = (i: number) => P + (i * (W - 2 * P)) / (days.length - 1);
  const y = (v: number) => H - 24 - (v / max) * (H - 50);
  const pts = vals.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const label = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${SERIES[k]} sur les 7 derniers jours : ${vals.join(", ")}`} className="chart">
      <polyline points={`${x(0)},${H - 24} ${pts} ${x(days.length - 1)},${H - 24}`} fill="rgba(46, 204, 140, .22)" stroke="none" />
      <polyline points={pts} fill="none" stroke="#2ecc8c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {vals.map((v, i) => (<g key={i}><circle cx={x(i)} cy={y(v)} r="4.5" fill="#fff" stroke="#2ecc8c" strokeWidth="2.5" />{v > 0 && <text x={x(i)} y={y(v) - 9} textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">{v}</text>}</g>))}
      {days.map((d, i) => (<text key={d.day} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="rgba(255,255,255,.85)">{label(d.day)}</text>))}
    </svg>
  );
}

const EVENT: Record<string, { text: string; Icon: typeof UserPlus }> = {
  gp_submitted: { text: "Nouveau compte GP en attente", Icon: UserPlus },
  gp_resubmitted: { text: "Dossier GP complété", Icon: UserPlus },
  gp_approve: { text: "Compte GP validé", Icon: BadgeCheck },
  gp_reject: { text: "Compte GP refusé", Icon: XCircle },
};

export default function AdminDashboard() {
  const [d, setD] = useState<Dashboard | null>(null);
  const [a, setA] = useState<Activity | null>(null);
  const [failed, setFailed] = useState(false);
  const [series, setSeries] = useState<SeriesKey>("users");

  useEffect(() => {
    Promise.all([rpcAdmin<Dashboard>("admin_dashboard"), rpcAdmin<Activity>("admin_activity")]).then(([x, y]) => { setD(x); setA(y); }).catch(() => setFailed(true));
  }, []);

  const todo = d ? d.gp_pending + d.gp_in_review + d.gp_needs_info : 0;

  return (
    <div className="stack adm">
      {failed && <div className="error" role="alert">Impossible de charger les chiffres pour le moment.</div>}
      {!failed && !d && <span className="muted">Chargement…</span>}
      {d && a && (
        <>
          <section className="adm-hero">
            <header className="adm-hero-head">
              <BarChart3 size={40} aria-hidden="true" />
              <div><h1>Tableau de bord</h1><p>Vue d&apos;ensemble de la plateforme</p></div>
            </header>
            <div className="adm-tiles">
              <div className="adm-tile"><Users size={30} color="#1f9d62" aria-hidden="true" /><div><strong>{d.users_total}</strong><span>Utilisateurs</span><Trend now={a.week.users} prev={a.week.users_prev} /></div></div>
              <div className="adm-tile"><Megaphone size={30} color="#1877f2" aria-hidden="true" /><div><strong>{d.trips_open}</strong><span>Annonces GP ouvertes</span><Trend now={a.week.trips} prev={a.week.trips_prev} /></div></div>
              <div className="adm-tile"><Package size={30} color="#e8920c" aria-hidden="true" /><div><strong>{d.requests_total}</strong><span>Demandes de colis</span><Trend now={a.week.requests} prev={a.week.requests_prev} /></div></div>
              <div className="adm-tile"><BadgeCheck size={30} color="#1f9d62" aria-hidden="true" /><div><strong>{d.gps_approved}</strong><span>GP validés</span><Trend now={a.week.gp_validated} prev={a.week.gp_validated_prev} /></div></div>
            </div>
            <div className="adm-chart">
              <div className="chips" role="group" aria-label="Série affichée">
                {(Object.keys(SERIES) as SeriesKey[]).map((k) => (
                  <button key={k} className="chip dark" aria-pressed={series === k} onClick={() => setSeries(k)}>{SERIES[k]}</button>
                ))}
                <span className="adm-range">7 derniers jours</span>
              </div>
              <Chart days={a.days} k={series} />
            </div>
          </section>

          <h2 className="adm-h"><span className="bar" aria-hidden="true" />Actions rapides</h2>
          <div className="adm-actions">
            <Link href="/admin/gp" className="card adm-action"><ShieldCheck size={32} aria-hidden="true" /><span>Valider les comptes GP</span>{todo > 0 && <em>{todo} à traiter</em>}</Link>
            <Link href="/admin/reclamations" className="card adm-action"><ShieldAlert size={32} aria-hidden="true" /><span>Réclamations</span>{a.reports_open > 0 && <em>{a.reports_open} ouvert{a.reports_open > 1 ? "s" : ""}</em>}</Link>
          </div>

          <h2 className="adm-h"><span className="bar" aria-hidden="true" />Activité récente</h2>
          {a.recent.length === 0 && <div className="notice">Aucune activité récente.</div>}
          {a.recent.map((r, i) => {
            const ev = EVENT[r.kind] ?? { text: r.kind, Icon: UserPlus };
            return (
              <Link key={i} href={`/admin/gp/${r.user_id}`} className="card app-row">
                <span className="adm-ico"><ev.Icon size={22} aria-hidden="true" /></span>
                <span className="grow"><strong>{ev.text}</strong><span className="muted">{r.who ?? "Compte"} · {ago(r.at)}</span></span>
                <ChevronRight size={18} aria-hidden="true" />
              </Link>
            );
          })}
        </>
      )}
    </div>
  );
}
