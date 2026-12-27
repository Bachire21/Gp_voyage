"use client";

import { useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import FormField from "@/components/FormField";
import { Place, currentPosition, mapLink, reverse, search } from "@/lib/geo";

export type Coords = { lat: number; lng: number } | null;

// Adresse : écrite à la main OU générée depuis la carte (position exacte de l'appareil, ou recherche).
// La position n'est gardée que si le texte n'a pas été modifié ensuite (sinon elle ne correspondrait plus).
export default function AddressField({ id, label, value, coords, country, locate, error, onChange }: {
  id: string; label: string; value: string; coords: Coords; country: "Maroc" | "Sénégal"; locate?: boolean; error?: string;
  onChange: (text: string, coords: Coords, city?: string) => void;
}) {
  const [busy, setBusy] = useState<"loc" | "search" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [results, setResults] = useState<Place[] | null>(null);
  const cc = country === "Maroc" ? "ma" : "sn";

  const pick = (p: Place) => { setResults(null); setMsg(null); onChange(p.label, { lat: p.lat, lng: p.lng }, p.city); };

  async function here() {
    setBusy("loc"); setMsg(null); setResults(null);
    try {
      const pos = await currentPosition();
      const p = await reverse(pos.lat, pos.lng);
      if (p.country && p.country !== cc) throw new Error(`Votre position n'est pas au ${country === "Maroc" ? "Maroc" : "Sénégal"} : écrivez l'adresse ou cherchez-la.`);
      pick(p);
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(null); }
  }
  async function find() {
    if (value.trim().length < 3) { setMsg("Écrivez d'abord quelques mots de l'adresse (quartier, rue, lieu connu)."); return; }
    setBusy("search"); setMsg(null);
    try {
      const r = await search(value.trim(), cc);
      setResults(r);
      if (r.length === 0) setMsg("Aucune adresse trouvée sur la carte : gardez votre texte, il sera enregistré tel quel.");
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(null); }
  }

  return (
    <div className="stack" style={{ gap: 6 }}>
      <FormField id={id} label={label} value={value} error={error} autoComplete="off"
        onChange={(e) => onChange(e.target.value, null)} hint="Écrivez l'adresse, ou générez-la depuis la carte." />
      <div className="row" style={{ gap: 8, flexWrap: "wrap", justifyContent: "flex-start" }}>
        {locate && (
          <button type="button" className="btn secondary" onClick={here} disabled={busy !== null}>
            {busy === "loc" ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <MapPin size={18} aria-hidden="true" />}&nbsp;Ma position exacte
          </button>
        )}
        <button type="button" className="btn secondary" onClick={find} disabled={busy !== null}>
          {busy === "search" ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}&nbsp;Chercher sur la carte
        </button>
      </div>
      {msg && <span className="muted" role="status">{msg}</span>}
      {results && results.length > 0 && (
        <div className="stack" style={{ gap: 4 }} role="listbox" aria-label="Adresses trouvées">
          {results.map((p, i) => (
            <button key={i} type="button" role="option" aria-selected="false" className="btn secondary" style={{ textAlign: "left", justifyContent: "flex-start", height: "auto", padding: "10px 12px" }} onClick={() => pick(p)}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      {coords && (
        <span className="muted">
          Position enregistrée ✓ · <a className="inline-link" href={mapLink(coords.lat, coords.lng)} target="_blank" rel="noopener">voir sur la carte</a>
        </span>
      )}
    </div>
  );
}
