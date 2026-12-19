"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Hero = { title: string; subtitle: string; image_url: string };

// Valeurs par défaut : utilisées tant que l'administrateur n'a rien personnalisé
// (table site_settings, clé « home_hero »).
const DEFAULT_HERO: Hero = {
  title: "Bienvenue sur GP Voyage",
  subtitle: "Découvrez les annonces des voyageurs et trouvez un GP pour votre colis.",
  image_url: "/hero-default.svg",
};

function clean(v: unknown): Hero {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const str = (x: unknown, max: number) => (typeof x === "string" && x.trim() ? x.trim().slice(0, max) : null);
  const img = str(o.image_url, 500);
  return {
    title: str(o.title, 80) ?? DEFAULT_HERO.title,
    subtitle: str(o.subtitle, 200) ?? DEFAULT_HERO.subtitle,
    image_url: img && (img.startsWith("https://") || img.startsWith("/")) ? img : DEFAULT_HERO.image_url,
  };
}

export default function HeroBanner() {
  const [hero, setHero] = useState<Hero>(DEFAULT_HERO);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase().from("site_settings").select("value").eq("key", "home_hero").maybeSingle();
        if (alive && data?.value) setHero(clean(data.value));
      } catch {
        /* table absente ou hors ligne : on garde les valeurs par défaut */
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="hero">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="hero-img" src={hero.image_url} alt="" />
      <div className="hero-text">
        <h1>{hero.title}</h1>
        <p>{hero.subtitle}</p>
      </div>
    </div>
  );
}
