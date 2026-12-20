"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { avatarUrl, removeAvatar, saveAvatar } from "@/lib/avatar";
import { CITY_SUGGESTIONS, COUNTRIES, Country, DIAL, nameError, normalizePhone, phoneOk } from "@/lib/validation";
import { useMyProfile } from "@/lib/useMyProfile";
import FormField from "@/components/FormField";
import AvatarPicker from "@/components/AvatarPicker";

type Values = { first: string; last: string; phone: string; country: Country; city: string; bio: string };
type Errors = Partial<Record<keyof Values, string>>;
const BIO_MAX = 300;

function validate(v: Values): Errors {
  const e: Errors = {};
  const fn = nameError(v.first, "Prénom");
  if (fn) e.first = fn;
  const ln = nameError(v.last, "Nom");
  if (ln) e.last = ln;
  if (!v.phone.trim()) e.phone = "Numéro de téléphone obligatoire.";
  else if (!phoneOk(normalizePhone(v.phone, v.country)))
    e.phone = `Numéro invalide. Format accepté : ${DIAL[v.country]} suivi de 9 chiffres (ou 0 suivi de 9 chiffres).`;
  const city = v.city.trim();
  if (!city) e.city = "Ville obligatoire.";
  else if (city.length < 2 || city.length > 80) e.city = "Ville : entre 2 et 80 caractères.";
  if (v.bio.length > BIO_MAX) e.bio = `Présentation : ${BIO_MAX} caractères maximum.`;
  return e;
}

export default function ModifierProfil() {
  const { user, profile, priv, error, loading, reload } = useMyProfile();
  const [v, setV] = useState<Values | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<keyof Values, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (profile && !v) {
      setV({
        first: priv?.first_name ?? "",
        last: priv?.last_name ?? "",
        phone: priv?.phone ?? "",
        country: (COUNTRIES as readonly string[]).includes(priv?.country ?? "") ? (priv!.country as Country) : "Maroc",
        city: priv?.city ?? "",
        bio: profile.bio ?? "",
      });
    }
  }, [profile, priv, v]);

  if (loading || !v) {
    return error ? <main><div className="error" role="alert">{error}</div></main> : <main className="muted">Chargement…</main>;
  }
  if (!profile || !user) return null;

  const lockedName = profile.account_type === "gp" && profile.verification === "approved";
  const errors = validate(v);
  const show = (k: keyof Values) => (submitted || touched[k] ? errors[k] ?? null : null);
  const set = <K extends keyof Values>(k: K, val: Values[K]) => {
    setMsg(null);
    setV((p) => (p ? { ...p, [k]: val } : p));
  };
  const blur = (k: keyof Values) => () => setTouched((t) => ({ ...t, [k]: true }));
  const existing = photoRemoved ? null : avatarUrl(supabase(), profile.avatar_path, profile.avatar_url);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v || !user || !profile) return;
    setSubmitted(true);
    setMsg(null);
    const errs = validate(v);
    const bad = (Object.keys(errs) as (keyof Values)[])[0];
    if (bad) {
      formRef.current?.querySelector<HTMLElement>(`[name="${bad}"]`)?.focus();
      return;
    }
    setBusy(true);
    const sb = supabase();
    try {
      const fields = {
        first_name: v.first.trim(),
        last_name: v.last.trim(),
        phone: normalizePhone(v.phone, v.country),
        country: v.country,
        city: v.city.trim(),
      };
      // Chaque écriture doit être confirmée par le serveur (ligne renvoyée), sinon on signale l'échec.
      let upd = await sb.from("profile_private").update(fields).eq("user_id", user.id).select("user_id");
      if (!upd.error && (upd.data?.length ?? 0) === 0) {
        const ins = await sb.from("profile_private").insert({ user_id: user.id, phone: fields.phone });
        if (ins.error) throw new Error(ins.error.message);
        upd = await sb.from("profile_private").update(fields).eq("user_id", user.id).select("user_id");
      }
      if (upd.error) throw new Error(upd.error.message);
      if ((upd.data?.length ?? 0) === 0) throw new Error("Enregistrement non confirmé par le serveur.");

      const bio = await sb.from("profiles").update({ bio: v.bio.trim() || null }).eq("id", user.id).select("id");
      if (bio.error) throw new Error(bio.error.message);
      if ((bio.data?.length ?? 0) === 0) throw new Error("Enregistrement non confirmé par le serveur.");

      if (photo) await saveAvatar(sb, user.id, photo, profile.avatar_path);
      else if (photoRemoved) await removeAvatar(sb, user.id, profile.avatar_path);

      setPhoto(null);
      setPhotoRemoved(false);
      await reload();
      setMsg({ type: "ok", text: "Profil enregistré." });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      setMsg({
        type: "error",
        text: m.includes("vérifié") ? m : `Enregistrement impossible. ${m ? `Détail : ${m}` : "Réessayez."}`,
      });
    }
    setBusy(false);
  }

  return (
    <main className="stack">
      <Link href="/profil" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <h1>Modifier mon profil</h1>
      {msg?.type === "ok" && <div className="ok" role="status"><CheckCircle2 size={18} aria-hidden="true" style={{ verticalAlign: -3 }} /> {msg.text}</div>}
      {msg?.type === "error" && <div className="error" role="alert">{msg.text}</div>}

      <form ref={formRef} onSubmit={submit} noValidate className="stack form-card card">
        <h2>Photo de profil</h2>
        <AvatarPicker
          value={photo}
          existingUrl={existing}
          busy={busy}
          onChange={(b) => {
            setMsg(null);
            setPhoto(b);
            setPhotoRemoved(b === null);
          }}
        />

        <h2>Informations personnelles</h2>
        {lockedName && <div className="notice">Votre identité est vérifiée : prénom et nom ne sont modifiables qu&apos;avec l&apos;accord de l&apos;administration.</div>}
        <FormField id="first" label="Prénom" autoComplete="given-name" disabled={lockedName} value={v.first} onChange={(e) => set("first", e.target.value)} onBlur={blur("first")} error={show("first")} />
        <FormField id="last" label="Nom" autoComplete="family-name" disabled={lockedName} value={v.last} onChange={(e) => set("last", e.target.value)} onBlur={blur("last")} error={show("last")} />
        <div className="ff">
          <label htmlFor="email">Adresse e-mail</label>
          <input id="email" value={user.email ?? ""} readOnly disabled />
          <span className="ff-hint">La modification de l&apos;adresse e-mail sera disponible prochainement.</span>
        </div>
        <FormField id="phone" label="Numéro de téléphone" type="tel" inputMode="tel" autoComplete="tel" hint="Privé : jamais affiché sur votre profil public." value={v.phone} onChange={(e) => set("phone", e.target.value)} onBlur={blur("phone")} error={show("phone")} />
        <div className="ff">
          <label htmlFor="country">Pays</label>
          <select id="country" name="country" value={v.country} onChange={(e) => set("country", e.target.value as Country)}>
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <FormField id="city" label="Ville" autoComplete="address-level2" list="cities" value={v.city} onChange={(e) => set("city", e.target.value)} onBlur={blur("city")} error={show("city")} />
        <datalist id="cities">{CITY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>

        <div className="ff">
          <label htmlFor="bio">Présentation personnelle <span className="muted">(facultative)</span></label>
          <textarea id="bio" name="bio" rows={4} maxLength={BIO_MAX + 50} value={v.bio} onChange={(e) => set("bio", e.target.value)} onBlur={blur("bio")} aria-invalid={show("bio") ? true : undefined} aria-describedby="bio-count" />
          <span id="bio-count" className="ff-hint" style={{ textAlign: "right" }}>{v.bio.length}/{BIO_MAX}</span>
          {show("bio") && <span className="ff-err" role="alert">{show("bio")}</span>}
        </div>

        <button className="btn" disabled={busy}>
          {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Enregistrement…</> : "Enregistrer"}
        </button>
      </form>
    </main>
  );
}
