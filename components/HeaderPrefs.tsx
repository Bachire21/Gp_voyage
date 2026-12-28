"use client";

import { useState } from "react";
import { Check, Languages, Moon, Sun } from "lucide-react";
import { usePrefs } from "@/components/Prefs";
import { LANGS, tr } from "@/lib/i18n";

// Thème (clair/sombre) et langue, à côté du profil dans l'en-tête.
export default function HeaderPrefs() {
  const { theme, lang, setTheme, setLang } = usePrefs();
  const [open, setOpen] = useState(false);
  const isDark = typeof document !== "undefined" ? document.documentElement.dataset.theme === "dark" : theme === "dark";
  return (
    <>
      <button
        type="button"
        className="icon-btn hp-btn"
        onClick={() => setTheme(isDark ? "light" : "dark")}
        aria-label={isDark ? tr("Clair") : tr("Sombre")}
        title={isDark ? tr("Clair") : tr("Sombre")}
      >
        {isDark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
      </button>
      <span className="hp-wrap">
        <button type="button" className="icon-btn hp-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={tr("Langue")} title={tr("Langue")}>
          <Languages size={20} aria-hidden="true" />
        </button>
        {open && (
          <>
            <div className="scrim" onClick={() => setOpen(false)} />
            <div className="hp-menu" role="menu">
              {LANGS.map((x) => (
                <button key={x.code} type="button" role="menuitemradio" aria-checked={lang === x.code} lang={x.code} className={lang === x.code ? "on" : ""} onClick={() => { setOpen(false); setLang(x.code); }}>
                  <span>{x.label}</span>
                  {lang === x.code && <Check size={16} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </>
        )}
      </span>
    </>
  );
}
