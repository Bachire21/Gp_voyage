"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { AppEvent, fetchEvents } from "@/lib/events";

const KEY = "gpv-events-dismissed";
const readDismissed = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
type View = Pick<AppEvent, "title" | "message" | "kind" | "emoji" | "link_url">;
const defaultEmoji = (k: string) => (k === "alert" ? "⚠️" : k === "info" ? "ℹ️" : "🎉");

// Une ligne animée : emoji qui rebondit, texte qui défile s'il est trop long, reflet qui balaie le fond.
export function EventItem({ e, onClose }: { e: View; onClose?: () => void }) {
  const box = useRef<HTMLSpanElement>(null);
  const [scroll, setScroll] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setScroll(el.scrollWidth > el.clientWidth + 2);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [e.title, e.message]);
  const text = <><strong>{e.title}</strong> · {e.message}</>;
  const body = (
    <>
      <span className="evt-emoji" aria-hidden="true">{e.emoji || defaultEmoji(e.kind)}</span>
      <span className="evt-view" ref={box}><span className={`evt-text${scroll ? " run" : ""}`} style={scroll ? { animationDuration: `${Math.max(10, (e.title.length + e.message.length) / 4)}s` } : undefined}>{text}</span></span>
    </>
  );
  return (
    <div className={`evt evt-${e.kind}`} role={e.kind === "alert" ? "alert" : "status"}>
      {e.link_url ? (e.link_url.startsWith("/") ? <Link href={e.link_url} className="ev-main evt-main">{body}</Link> : <a href={e.link_url} className="ev-main evt-main" target="_blank" rel="noopener">{body}</a>) : <div className="ev-main evt-main">{body}</div>}
      {onClose && <button type="button" className="evt-x" onClick={onClose} aria-label="Fermer"><X size={16} aria-hidden="true" /></button>}
    </div>
  );
}

// Bandeau d'événements dans l'en-tête de l'application (Noël, Magal de Touba…), publié par l'administration.
// Plusieurs événements défilent à tour de rôle ; chacun peut être fermé ; ils disparaissent seuls à la date de fin.
export default function EventBanner({ audience }: { audience: "client" | "gp" | "visitor" }) {
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [i, setI] = useState(0);
  useEffect(() => {
    setHidden(readDismissed());
    let alive = true;
    fetchEvents(audience).then((e) => { if (alive) setEvents(e); });
    return () => { alive = false; };
  }, [audience]);
  const shown = events.filter((e) => !hidden.includes(e.id));
  useEffect(() => {
    if (shown.length < 2) return;
    const t = setInterval(() => setI((x) => x + 1), 7000);
    return () => clearInterval(t);
  }, [shown.length]);
  if (shown.length === 0) return null;
  const cur = shown[i % shown.length];
  const close = () => {
    const next = [...hidden, cur.id];
    setHidden(next);
    try { localStorage.setItem(KEY, JSON.stringify(next.slice(-50))); } catch { /* fermeture valable pour cette visite */ }
  };
  return (
    <div className="evt-wrap" aria-label="Événements">
      <div key={cur.id} className="evt-slide"><EventItem e={cur} onClose={close} /></div>
      {shown.length > 1 && <div className="evt-dots" aria-hidden="true">{shown.map((e, k) => <span key={e.id} className={k === i % shown.length ? "on" : ""} />)}</div>}
    </div>
  );
}
