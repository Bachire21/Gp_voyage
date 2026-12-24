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

// Courbe lissée (Catmull-Rom → Bézier) tracée uniquement à partir des chiffres réels de la base.
function smooth(pts: [number, number][]): string {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function Chart({ days, k }: { days: Day[]; k: SeriesKey }) {
  const W = 340, H = 150, PL = 26, PR = 12, TOP = 14, BOT = 26;
  const vals = days.map((d) => d[k]);
  const rawMax = Math.max(...vals, 0);
  const max = Math.max(4, Math.ceil(rawMax / 4) * 4); // graduations entières : 0, max/4, … max
  const x = (i: number) => PL + (i * (W - PL - PR)) / (days.length - 1);
  const y = (v: number) => H - BOT - (v / max) * (H - BOT - TOP);
  const pts: [number, number][] = vals.map((v, i) => [x(i), y(v)]);
  const line = smooth(pts);
  const label = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
  const ticks = [0, 1, 2, 3, 4].map((t) => (max * t) / 4);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${SERIES[k]} sur les 7 derniers jours : ${vals.join(", ")}`} className="chart">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,.18)" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 4"} />
          <text x={PL - 6} y={y(t) + 3.5} textAnchor="end" fontSize="10" fill="rgba(255,255,255,.8)">{t}</text>
        </g>
      ))}
      <path d={`${line} L${x(days.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="rgba(46, 204, 140, .22)" stroke="none" />
      <path d={line} fill="none" stroke="#2ecc8c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {vals.map((v, i) => (<g key={i}><circle cx={x(i)} cy={y(v)} r="3.5" fill="#fff" stroke="#2ecc8c" strokeWidth="2" />{v > 0 && <text x={x(i)} y={y(v) - 8} textAnchor="middle" fontSize="10" fill="#fff" fontWeight="700">{v}</text>}</g>))}
      {days.map((d, i) => (<text key={d.day} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,.9)">{label(d.day)}</text>))}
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
    Promise.all([rpcAdmin<Dashboard>("admin_dashboard"), rpcAdmin<Activity>("admin_activity")]).then(([x, y]) => { if (!y || !Array.isArray(y.days) || y.days.length < 2) throw new Error("bad"); setD(x); setA(y); }).catch(() => setFailed(true));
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
