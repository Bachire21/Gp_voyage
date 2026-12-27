"use client";

import type { ReactNode } from "react";

// Éléments communs de l'espace Administration (mise en page sobre, façon back-office).
export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="ad-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {actions && <div className="ad-head-actions">{actions}</div>}
    </div>
  );
}

export type Tone = "wait" | "move" | "done" | "bad" | "other";
export function Pill({ tone = "other", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`ad-pill ${tone}`}>{children}</span>;
}

// Tonalité d'un statut de colis.
export function requestTone(s: string): Tone {
  if (["pending", "awaiting_gp", "proposals_received", "accepted"].includes(s)) return "wait";
  if (["paid", "handed_over", "picked_up", "in_transit", "arrived"].includes(s)) return "move";
  if (["delivered", "closed"].includes(s)) return "done";
  if (["refused", "cancelled", "disputed"].includes(s)) return "bad";
  return "other";
}

export function Segmented({ value, options, onChange, label }: { value: string; options: [string, string][]; onChange: (v: string) => void; label: string }) {
  return (
    <div className="ad-seg" role="group" aria-label={label}>
      {options.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}

// États vides, chargement et erreur homogènes.
export function State({ loading, failed, empty, failText, emptyText }: { loading?: boolean; failed?: boolean; empty?: boolean; failText: string; emptyText: string }) {
  if (failed) return <div className="error" role="alert">{failText}</div>;
  if (loading) return <div className="ad-skel" aria-busy="true"><span /><span /><span /></div>;
  if (empty) return <div className="ad-empty">{emptyText}</div>;
  return null;
}

// Tableau sur ordinateur, cartes empilées sur téléphone (les td portent data-label).
export function Table({ head, children, caption }: { head: string[]; children: ReactNode; caption: string }) {
  return (
    <div className="ad-card ad-tablewrap">
      <table className="dt">
        <caption className="sr">{caption}</caption>
        <thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
