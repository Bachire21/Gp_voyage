"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Pause, Play } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { SLIDER_DEFAULT, clampSeconds, slideUrl, type Slide } from "@/lib/slides";

type View = { key: string; image: string; title: string; subtitle: string; cta_label: string; cta_href: string };

// Valeurs par défaut : utilisées tant que l'administrateur n'a ajouté aucune diapositive
// (Administration > Gestion du contenu).
const DEFAULT_VIEW: View = {
  key: "default",
  image: "/hero-default.jpg",
  title: "Voyagez sereinement avec GP Voyage",
  subtitle: "Trouvez un GP fiable pour vos colis en toute confiance.",
  cta_label: "Découvrir",
  cta_href: "/trajets",
};

function toView(s: Slide): View {
  // Une diapositive sans aucun texte reçoit les textes par défaut de la maquette (le texte ne disparaît jamais).
  if (!s.title.trim() && !s.subtitle.trim() && !s.cta_label.trim()) {
    return { ...DEFAULT_VIEW, key: s.id, image: slideUrl(s.image_path) };
  }
  return { key: s.id, image: slideUrl(s.image_path), title: s.title, subtitle: s.subtitle, cta_label: s.cta_label, cta_href: s.cta_href };
}

export default function HeroBanner() {
  const [views, setViews] = useState<View[]>([DEFAULT_VIEW]);
  const [seconds, setSeconds] = useState(SLIDER_DEFAULT);
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [touching, setTouching] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const sb = supabase();
        const [s, c] = await Promise.all([
          sb.from("home_slides").select("id, image_path, title, subtitle, cta_label, cta_href, position, active").eq("active", true).order("position").order("created_at"),
          sb.from("site_settings").select("value").eq("key", "home_slider").maybeSingle(),
        ]);
        if (!alive) return;
        const list = ((s.data as Slide[]) ?? []).slice(0, 6);
        if (list.length > 0) {
          setViews(list.map(toView));
          setIndex(0);
        }
        const v = c.data?.value as { seconds?: unknown } | null | undefined;
        if (v) setSeconds(clampSeconds(v.seconds));
      } catch {
        /* tables absentes ou hors ligne : on garde la bannière par défaut */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    setReduced(!!mq?.matches);
    const onVis = () => setHidden(document.visibilityState === "hidden");
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const count = views.length;
  const playing = count > 1 && !userPaused && !reduced && !hover && !focus && !touching && !hidden;

  // Le minuteur repart à zéro à chaque changement de diapositive (y compris manuel).
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), seconds * 1000);
    return () => clearTimeout(t);
  }, [playing, index, count, seconds]);

  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  function onTouchEnd(e: React.TouchEvent) {
    const x0 = touchX.current;
    touchX.current = null;
    setTouching(false);
    if (x0 === null || count < 2) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
  }

  return (
    <section
      className="hero"
      aria-roledescription="carrousel"
      aria-label="À la une"
      onPointerEnter={(e) => setHover(e.pointerType === "mouse")}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => setFocus(e.target.matches(":focus-visible"))}
      onBlur={() => setFocus(false)}
      onTouchStart={(e) => {
        touchX.current = e.touches[0].clientX;
        setTouching(true);
      }}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => setTouching(false)}
      data-testid="hero"
    >
      {views.map((v, i) => {
        const active = i === index;
        const external = v.cta_href.startsWith("https://");
        return (
          <div
            key={v.key}
            className={`hero-slide${active ? " on" : ""}`}
            role="group"
            aria-roledescription="diapositive"
            aria-label={`${i + 1} sur ${count}`}
            aria-hidden={!active}
            inert={!active}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="hero-img"
              style={{ objectPosition: "right center" }}
              src={broken[v.key] ? DEFAULT_VIEW.image : v.image}
              alt=""
              loading={i === 0 ? "eager" : "lazy"}
              onError={() => setBroken((b) => ({ ...b, [v.key]: true }))}
            />
            <div className="hero-text">
              {v.title && <h1 className="hero-title">{v.title}</h1>}
              {v.subtitle && <p>{v.subtitle}</p>}
              {v.cta_label && v.cta_href &&
                (external ? (
                  <a href={v.cta_href} target="_blank" rel="noopener noreferrer" className="hero-cta">{v.cta_label} <ArrowRight size={18} aria-hidden="true" /></a>
                ) : (
                  <Link href={v.cta_href} className="hero-cta">{v.cta_label} <ArrowRight size={18} aria-hidden="true" /></Link>
                ))}
            </div>
          </div>
        );
      })}
      {count > 1 && (
        <>
          <button
            type="button"
            className="hero-pause"
            aria-label={userPaused ? "Reprendre le défilement" : "Mettre le défilement en pause"}
            onClick={() => setUserPaused((p) => !p)}
          >
            {userPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>
          <div className="hero-dots" role="group" aria-label="Choisir une diapositive">
            {views.map((v, i) => (
              <button key={v.key} type="button" className="hero-dot" aria-label={`Diapositive ${i + 1}`} aria-current={i === index} onClick={() => go(i)}>
                <span className={i === index ? "on" : ""} />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
