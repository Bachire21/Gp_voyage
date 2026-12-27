"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { AppEvent, fetchEvents } from "@/lib/events";

const KEY = "gpv-events-dismissed";
const readDismissed = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };

// Événements et annonces publiés par l'administration (Noël, Magal de Touba…). Chaque personne peut les fermer ; ils disparaissent seuls à la date de fin.
export default function EventBanner({ audience }: { audience: "client" | "gp" | "visitor" }) {
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    setHidden(readDismissed());
    let alive = true;
    fetchEvents(audience).then((e) => { if (alive) setEvents(e); });
    return () => { alive = false; };
  }, [audience]);
  const shown = events.filter((e) => !hidden.includes(e.id));
  if (shown.length === 0) return null;
  const close = (id: string) => {
    const next = [...hidden, id];
    setHidden(next);
    try { localStorage.setItem(KEY, JSON.stringify(next.slice(-50))); } catch { /* fermeture valable pour cette visite */ }
  };
  return (
    <section className="ev-list" aria-label="Événements">
      {shown.map((e) => {
        const body = (
          <>
            <span className="ev-emoji" aria-hidden="true">{e.emoji || (e.kind === "alert" ? "⚠️" : e.kind === "info" ? "ℹ️" : "🎉")}</span>
            <span className="ev-text"><strong>{e.title}</strong><span>{e.message}</span></span>
          </>
        );
        return (
          <div key={e.id} className={`ev ev-${e.kind}`} role={e.kind === "alert" ? "alert" : "status"}>
            {e.link_url ? (e.link_url.startsWith("/") ? <Link href={e.link_url} className="ev-main">{body}</Link> : <a href={e.link_url} className="ev-main" target="_blank" rel="noopener">{body}</a>) : <div className="ev-main">{body}</div>}
            <button type="button" className="ev-x" onClick={() => close(e.id)} aria-label="Fermer"><X size={18} aria-hidden="true" /></button>
          </div>
        );
      })}
    </section>
  );
}
