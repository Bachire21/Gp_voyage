"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { saveAvatar } from "@/lib/avatar";
import {
  CITY_SUGGESTIONS, COUNTRIES, Country, DIAL,
  emailOk, nameError, normalizePhone, passwordOk, phoneOk,
} from "@/lib/validation";
import FormField from "@/components/FormField";
import PasswordField from "@/components/PasswordField";
import AvatarPicker from "@/components/AvatarPicker";
import GoogleButton from "@/components/GoogleButton";
import { useSlot } from "@/lib/useSlot";

type Values = {
  first: string; last: string; email: string; phone: string; country: Country; city: string;
  password: string; confirm: string; terms: boolean; privacy: boolean;
};
type Errors = Partial<Record<keyof Values, string>>;

const INITIAL: Values = {
  first: "", last: "", email: "", phone: "", country: "Maroc", city: "",
  password: "", confirm: "", terms: false, privacy: false,
};
const ORDER: (keyof Values)[] = ["first", "last", "email", "phone", "country", "city", "password", "confirm", "terms", "privacy"];

function validate(v: Values): Errors {
  const e: Errors = {};
  const fn = nameError(v.first, "Prénom");
  if (fn) e.first = fn;
  const ln = nameError(v.last, "Nom");
  if (ln) e.last = ln;
  if (!v.email.trim()) e.email = "Adresse e-mail obligatoire.";
  else if (!emailOk(v.email)) e.email = "Adresse e-mail invalide (exemple : nom@exemple.com).";
  if (!v.phone.trim()) e.phone = "Numéro de téléphone obligatoire.";
  else if (!phoneOk(normalizePhone(v.phone, v.country)))
    e.phone = `Numéro invalide. Format accepté : ${DIAL[v.country]} suivi de 9 chiffres (ou 0 suivi de 9 chiffres).`;
  const city = v.city.trim();
  if (!city) e.city = "Ville obligatoire.";
  else if (city.length < 2 || city.length > 80) e.city = "Ville : entre 2 et 80 caractères.";
  if (!v.password) e.password = "Mot de passe obligatoire.";
  else if (!passwordOk(v.password)) e.password = "Mot de passe trop faible : suivez les critères ci-dessous.";
  if (!v.confirm) e.confirm = "Confirmez votre mot de passe.";
  else if (v.confirm !== v.password) e.confirm = "Les deux mots de passe ne correspondent pas.";
  if (!v.terms) e.terms = "Vous devez accepter les conditions d'utilisation.";
  if (!v.privacy) e.privacy = "Vous devez accepter la politique de confidentialité.";
  return e;
}

export default function InscriptionClient() {
  const router = useRouter();
  const slotReady = useSlot("main");
  const [v, setV] = useState<Values>(INITIAL);
  const [touched, setTouched] = useState<Partial<Record<keyof Values, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFieldError, setServerFieldError] = useState<Errors>({});
  const [done, setDone] = useState<null | { confirmEmail: boolean; photoFailed: boolean }>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const errors = { ...validate(v), ...serverFieldError };
  const show = (k: keyof Values) => (submitted || touched[k] ? errors[k] ?? null : null);
  const set = <K extends keyof Values>(k: K, val: Values[K]) => {
    setV((p) => ({ ...p, [k]: val }));
    if (serverFieldError[k]) setServerFieldError((p) => ({ ...p, [k]: undefined }));
  };
  const blur = (k: keyof Values) => () => setTouched((t) => ({ ...t, [k]: true }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setServerError(null);
    const errs = validate(v);
    const firstBad = ORDER.find((k) => errs[k]);
    if (firstBad) {
      const el = formRef.current?.querySelector<HTMLElement>(`[name="${firstBad}"]`);
      el?.focus();
      return;
    }
    setBusy(true);
    const sb = supabase();
    const email = v.email.trim().toLowerCase();
    const res = await sb.auth.signUp({
      email,
      password: v.password,
      options: {
        emailRedirectTo: `${window.location.origin}/connexion`,
        data: {
          account_type: "client",
          first_name: v.first.trim(),
          last_name: v.last.trim(),
          phone: normalizePhone(v.phone, v.country),
          country: v.country,
          city: v.city.trim(),
          terms: true,
          privacy: true,
        },
      },
    });
    if (res.error) {
      setBusy(false);
      const m = res.error.message.toLowerCase();
      if (m.includes("already") || m.includes("registered")) {
        setServerFieldError({ email: "Un compte existe déjà avec cette adresse e-mail. Connectez-vous." });
        formRef.current?.querySelector<HTMLElement>('[name="email"]')?.focus();
      } else if (m.includes("fetch") || m.includes("network")) {
        setServerError("Connexion au serveur impossible. Vérifiez votre connexion internet et réessayez.");
      } else if (m.includes("password")) {
        setServerFieldError({ password: "Mot de passe refusé par le serveur : choisissez-en un plus long ou plus complexe." });
      } else if (m.includes("rate") || m.includes("too many")) {
        setServerError("Trop de tentatives. Patientez quelques minutes avant de réessayer.");
      } else {
        setServerError(`Inscription impossible pour le moment. Détail technique : ${res.error.message}`);
      }
      return;
    }
    // Supabase renvoie un faux utilisateur sans identité quand l'e-mail existe déjà (confirmation active)
    if (res.data.user && (res.data.user.identities?.length ?? 1) === 0) {
      setBusy(false);
      setServerFieldError({ email: "Un compte existe déjà avec cette adresse e-mail. Connectez-vous." });
      return;
    }
    let photoFailed = false;
    if (res.data.session && res.data.user && photo) {
      try {
        await saveAvatar(sb, res.data.user.id, photo);
      } catch {
        photoFailed = true;
      }
    }
    setBusy(false);
    setDone({ confirmEmail: !res.data.session, photoFailed: photoFailed || (!res.data.session && !!photo) });
  }

  if (!slotReady) return <main className="muted">Chargement…</main>;

  if (done) {
    return (
      <main className="stack">
        <div className="card success">
          {done.confirmEmail ? <MailCheck size={44} aria-hidden="true" /> : <CheckCircle2 size={44} aria-hidden="true" />}
          <h1>{done.confirmEmail ? "Vérifiez votre e-mail" : "Compte créé"}</h1>
          {done.confirmEmail ? (
            <p>
              Un message de confirmation a été envoyé à <strong>{v.email.trim()}</strong>. Cliquez sur le lien, puis connectez-vous
              pour accéder à votre espace Client.
            </p>
          ) : (
            <p>Bienvenue sur GP Voyage, {v.first.trim()}. Votre compte Client est prêt.</p>
          )}
          {done.photoFailed && (
            <div className="notice">
              {done.confirmEmail
                ? "Votre photo n'a pas pu être enregistrée avant la confirmation de l'e-mail. Vous pourrez l'ajouter depuis votre profil."
                : "Votre photo n'a pas pu être enregistrée. Vous pourrez l'ajouter depuis votre profil."}
            </div>
          )}
          {done.confirmEmail ? (
            <Link href="/connexion" className="btn">Aller à la connexion</Link>
          ) : (
            <button className="btn" onClick={() => router.push("/")}>Accéder à mon espace</button>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="stack">
      <Link href="/inscription" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <div>
        <h1>Compte Client</h1>
        <p className="muted">Envoyez ou recevez des colis grâce aux voyageurs GP entre le Maroc et le Sénégal.</p>
      </div>

      <GoogleButton />
      <div className="or" role="separator"><span>ou avec votre e-mail</span></div>

      <form ref={formRef} onSubmit={submit} noValidate className="stack form-card card">
        <h2>Photo de profil <span className="muted">(facultative)</span></h2>
        <AvatarPicker value={photo} onChange={setPhoto} busy={busy} />

        <h2>Informations personnelles</h2>
        <FormField id="first" label="Prénom" autoComplete="given-name" value={v.first} onChange={(e) => set("first", e.target.value)} onBlur={blur("first")} error={show("first")} />
        <FormField id="last" label="Nom" autoComplete="family-name" value={v.last} onChange={(e) => set("last", e.target.value)} onBlur={blur("last")} error={show("last")} />
        <FormField id="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={v.email} onChange={(e) => set("email", e.target.value)} onBlur={blur("email")} error={show("email")} />
        <FormField id="phone" label="Numéro de téléphone" type="tel" inputMode="tel" autoComplete="tel" placeholder={`${DIAL[v.country]} 6 12 34 56 78`} hint={`Indicatif ${DIAL[v.country]} ajouté automatiquement si vous commencez par 0.`} value={v.phone} onChange={(e) => set("phone", e.target.value)} onBlur={blur("phone")} error={show("phone")} />
        <div className="ff">
          <label htmlFor="country">Pays</label>
          <select id="country" name="country" value={v.country} onChange={(e) => set("country", e.target.value as Country)} autoComplete="country-name">
            {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <FormField id="city" label="Ville" autoComplete="address-level2" list="cities" value={v.city} onChange={(e) => set("city", e.target.value)} onBlur={blur("city")} error={show("city")} />
        <datalist id="cities">{CITY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>

        <h2>Sécurité</h2>
        <PasswordField id="password" label="Mot de passe" autoComplete="new-password" value={v.password} onChange={(x) => set("password", x)} onBlur={blur("password")} error={show("password")} showRules />
        <PasswordField id="confirm" label="Confirmation du mot de passe" autoComplete="new-password" value={v.confirm} onChange={(x) => set("confirm", x)} onBlur={blur("confirm")} error={show("confirm")} />

        <h2>Consentement</h2>
        <div className="ff">
          <label className="check">
            <input type="checkbox" name="terms" checked={v.terms} onChange={(e) => set("terms", e.target.checked)} onBlur={blur("terms")} aria-invalid={show("terms") ? true : undefined} />
            <span>J&apos;accepte les <Link href="/conditions" target="_blank">conditions d&apos;utilisation</Link>.</span>
          </label>
          {show("terms") && <span className="ff-err" role="alert">{show("terms")}</span>}
        </div>
        <div className="ff">
          <label className="check">
            <input type="checkbox" name="privacy" checked={v.privacy} onChange={(e) => set("privacy", e.target.checked)} onBlur={blur("privacy")} aria-invalid={show("privacy") ? true : undefined} />
            <span>J&apos;accepte la <Link href="/confidentialite" target="_blank">politique de confidentialité</Link>.</span>
          </label>
          {show("privacy") && <span className="ff-err" role="alert">{show("privacy")}</span>}
        </div>

        {serverError && <div className="error" role="alert">{serverError}</div>}
        <button className="btn" disabled={busy}>
          {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Création en cours…</> : "Créer mon compte Client"}
        </button>
      </form>
      <Link href="/connexion" className="text-link">J&apos;ai déjà un compte : me connecter</Link>
    </main>
  );
}
