"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { Lang, LANGS, setCurrentLang, tr } from "@/lib/i18n";

export type Theme = "system" | "light" | "dark";
type Ctx = { theme: Theme; lang: Lang; setTheme: (t: Theme) => void; setLang: (l: Lang) => void };
const PrefsCtx = createContext<Ctx>({ theme: "system", lang: "fr", setTheme: () => {}, setLang: () => {} });
export const usePrefs = () => useContext(PrefsCtx);

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* stockage indisponible : le réglage vaut pour cette visite */ } };

function applyTheme(t: Theme) {
  const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b1a13" : "#0B5D3B");
}

// Thème et langue : réglages de l'appareil (communs aux comptes Client, GP et Admin).
// Changer de langue recrée l'arbre (key) : tous les textes se relisent dans la nouvelle langue.
export default function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("system");
  const [lang, setLangState] = useState<Lang>("fr");
  setCurrentLang(lang);

  useEffect(() => {
    const t = read("gpv-theme");
    const l = read("gpv-lang");
    if (t === "light" || t === "dark" || t === "system") setThemeState(t);
    if (l === "en" || l === "ar" || l === "fr") setLangState(l);
  }, []);
  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const setTheme = (t: Theme) => { write("gpv-theme", t); setThemeState(t); };
  const setLang = (l: Lang) => { write("gpv-lang", l); setCurrentLang(l); setLangState(l); };
  return <PrefsCtx.Provider value={{ theme, lang, setTheme, setLang }}><div key={lang} style={{ display: "contents" }}>{children}</div></PrefsCtx.Provider>;
}

// Sélecteur de thème + langue (page Paramètres, valable pour Client et GP).
export function PrefsPicker() {
  const { theme, lang, setTheme, setLang } = usePrefs();
  const themes: { v: Theme; label: string }[] = [{ v: "system", label: tr("Automatique") }, { v: "light", label: tr("Clair") }, { v: "dark", label: tr("Sombre") }];
  return (
    <section className="card stack" id="apparence">
      <h2>{tr("Apparence et langue")}</h2>
      <strong>{tr("Thème")}</strong>
      <div className="seg" role="radiogroup" aria-label={tr("Thème")}>
        {themes.map((x) => (
          <button key={x.v} type="button" role="radio" aria-checked={theme === x.v} aria-selected={theme === x.v} className={theme === x.v ? "on" : ""} onClick={() => setTheme(x.v)}>{x.label}</button>
        ))}
      </div>
      <strong>{tr("Langue")}</strong>
      <div className="seg" role="radiogroup" aria-label={tr("Langue")}>
        {LANGS.map((x) => (
          <button key={x.code} type="button" role="radio" aria-checked={lang === x.code} aria-selected={lang === x.code} className={lang === x.code ? "on" : ""} onClick={() => setLang(x.code)} lang={x.code}>{x.label}</button>
        ))}
      </div>
      <span className="muted">{tr("Réglage enregistré sur cet appareil, valable pour tous vos comptes. Certains écrans restent en français.")}</span>
    </section>
  );
}
