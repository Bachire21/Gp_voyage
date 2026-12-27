"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, ChevronRight, Megaphone, Package, ShieldAlert, ShieldCheck, TrendingDown, TrendingUp, UserPlus, Users, XCircle } from "lucide-react";
import { Dashboard, rpcAdmin } from "@/lib/admin";
import { ago } from "@/lib/format";
import { PageHead, Segmented } from "@/components/admin/ui";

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
          <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} className="ch-grid" strokeWidth="1" strokeDasharray={t === 0 ? undefined : "3 4"} />
          <text x={PL - 6} y={y(t) + 3.5} textAnchor="end" fontSize="10" className="ch-txt">{t}</text>
        </g>
      ))}
      <path d={`${line} L${x(days.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} className="ch-area" stroke="none" />
      <path d={line} fill="none" className="ch-line" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {vals.map((v, i) => (<g key={i}><circle cx={x(i)} cy={y(v)} r="3.5" className="ch-dot" strokeWidth="2" />{v > 0 && <text x={x(i)} y={y(v) - 8} textAnchor="middle" fontSize="10" className="ch-val" fontWeight="700">{v}</text>}</g>))}
      {days.map((d, i) => (<text key={d.day} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" className="ch-txt">{label(d.day)}</text>))}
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

  const kpis = d && a ? [
    { Icon: Users, tone: "g", v: d.users_total, l: "Utilisateurs", now: a.week.users, prev: a.week.users_prev },
    { Icon: Megaphone, tone: "b", v: d.trips_open, l: "Annonces GP ouvertes", now: a.week.trips, prev: a.week.trips_prev },
    { Icon: Package, tone: "o", v: d.requests_total, l: "Demandes de colis", now: a.week.requests, prev: a.week.requests_prev },
    { Icon: BadgeCheck, tone: "g", v: d.gps_approved, l: "GP validés", now: a.week.gp_validated, prev: a.week.gp_validated_prev },
  ] : [];
  const today = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="stack">
      <PageHead title="Tableau de bord" sub={`Vue d'ensemble de la plateforme · ${today}`} />
      {failed && <div className="error" role="alert">Impossible de charger les chiffres pour le moment.</div>}
      {!failed && !d && <div className="ad-skel" aria-busy="true"><span /><span /><span /></div>}
      {d && a && (
        <>
          <section className="ad-kpis" aria-label="Indicateurs">
            {kpis.map((k) => (
              <div key={k.l} className="ad-card ad-kpi">
                <span className={`ad-kpi-ico ${k.tone}`}><k.Icon size={22} aria-hidden="true" /></span>
                <div><span className="ad-kpi-l">{k.l}</span><strong>{k.v}</strong><Trend now={k.now} prev={k.prev} /></div>
              </div>
            ))}
          </section>

          <div className="ad-cols">
            <section className="ad-card ad-pad" aria-label="Évolution">
              <div className="ad-card-head">
                <h2>Évolution sur 7 jours</h2>
                <Segmented label="Série affichée" value={series} onChange={(v) => setSeries(v as SeriesKey)} options={(Object.keys(SERIES) as SeriesKey[]).map((k) => [k, SERIES[k]])} />
              </div>
              <Chart days={a.days} k={series} />
            </section>

            <section className="ad-card ad-pad" aria-label="À traiter">
              <div className="ad-card-head"><h2>À traiter</h2></div>
              <Link href="/admin/gp" className="ad-todo"><span className="ad-kpi-ico g"><ShieldCheck size={20} aria-hidden="true" /></span><span className="grow"><strong>Comptes GP à valider</strong><small>Dossiers en attente, en cours ou à compléter</small></span><b className={todo > 0 ? "on" : ""}>{todo}</b></Link>
              <Link href="/admin/reclamations" className="ad-todo"><span className="ad-kpi-ico o"><ShieldAlert size={20} aria-hidden="true" /></span><span className="grow"><strong>Réclamations ouvertes</strong><small>Une réponse écrite est envoyée au client</small></span><b className={a.reports_open > 0 ? "on" : ""}>{a.reports_open}</b></Link>
            </section>
          </div>

          <section className="ad-card ad-pad" aria-label="Activité récente">
            <div className="ad-card-head"><h2>Activité récente</h2></div>
            {a.recent.length === 0 && <div className="ad-empty">Aucune activité récente.</div>}
            {a.recent.map((r, i) => {
              const ev = EVENT[r.kind] ?? { text: r.kind, Icon: UserPlus };
              return (
                <Link key={i} href={`/admin/gp/${r.user_id}`} className="ad-feed">
                  <span className="adm-ico"><ev.Icon size={20} aria-hidden="true" /></span>
                  <span className="grow"><strong>{ev.text}</strong><small>{r.who ?? "Compte"}</small></span>
                  <small>{ago(r.at)}</small>
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
