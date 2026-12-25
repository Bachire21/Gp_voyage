"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { saveAvatar } from "@/lib/avatar";
import {
  CITY_SUGGESTIONS, COUNTRIES, Country, DIAL, DOC_MAX, docError, docExt,
  emailOk, nameError, normalizePhone, passwordOk, phoneOk,
} from "@/lib/validation";
import FormField from "@/components/FormField";
import PasswordField from "@/components/PasswordField";
import AvatarPicker from "@/components/AvatarPicker";
import { useSlot } from "@/lib/useSlot";

type Values = {
  first: string; last: string; email: string; phone: string; country: Country; city: string; password: string; confirm: string;
  kind: "independent" | "company_member"; business: string; company: string; manager: string; bio: string;
  terms: boolean; privacy: boolean; truth: boolean;
};
type Errors = Partial<Record<keyof Values | "idDoc" | "selfie" | "ticket", string>>;

const INITIAL: Values = {
  first: "", last: "", email: "", phone: "", country: "Sénégal", city: "", password: "", confirm: "",
  kind: "independent", business: "", company: "", manager: "", bio: "", terms: false, privacy: false, truth: false,
};
const STEPS = ["Informations", "Profil GP", "Documents", "Récapitulatif"];

export default function InscriptionGp() {
  const router = useRouter();
  const slotReady = useSlot("gp");
  const [step, setStep] = useState(0);
  const [v, setV] = useState<Values>(INITIAL);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [idDoc, setIdDoc] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [ticket, setTicket] = useState<File | null>(null);
  const [tried, setTried] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverField, setServerField] = useState<Errors>({});
  const [done, setDone] = useState<null | { confirmEmail: boolean; dossierSent: boolean; problem: string | null }>(null);
  const top = useRef<HTMLDivElement>(null);

  const set = <K extends keyof Values>(k: K, val: Values[K]) => {
    setV((p) => ({ ...p, [k]: val }));
    if (serverField[k]) setServerField((p) => ({ ...p, [k]: undefined }));
  };

  function errorsFor(s: number): Errors {
    const e: Errors = {};
    if (s === 0) {
      const fn = nameError(v.first, "Prénom"); if (fn) e.first = fn;
      const ln = nameError(v.last, "Nom"); if (ln) e.last = ln;
      if (!v.email.trim()) e.email = "Adresse e-mail obligatoire.";
      else if (!emailOk(v.email)) e.email = "Adresse e-mail invalide (exemple : nom@exemple.com).";
      if (!v.phone.trim()) e.phone = "Numéro de téléphone obligatoire.";
      else if (!phoneOk(normalizePhone(v.phone, v.country))) e.phone = `Numéro invalide. Format accepté : ${DIAL[v.country]} suivi de 9 chiffres (ou 0 suivi de 9 chiffres).`;
      const c = v.city.trim();
      if (!c) e.city = "Ville obligatoire."; else if (c.length < 2 || c.length > 80) e.city = "Ville : entre 2 et 80 caractères.";
      if (!v.password) e.password = "Mot de passe obligatoire.";
      else if (!passwordOk(v.password)) e.password = "Mot de passe trop faible : suivez les critères ci-dessous.";
      if (!v.confirm) e.confirm = "Confirmez votre mot de passe.";
      else if (v.confirm !== v.password) e.confirm = "Les deux mots de passe ne correspondent pas.";
    }
    if (s === 1) {
      const b = v.bio.trim();
      if (b.length < 20) e.bio = "Présentation trop courte (20 caractères minimum).";
      else if (b.length > 1000) e.bio = "Présentation : 1000 caractères maximum.";
      if (v.kind === "company_member") {
        if (v.company.trim().length < 2) e.company = "Nom de l'entreprise obligatoire.";
        if (!emailOk(v.manager)) e.manager = "E-mail du responsable invalide.";
      }
    }
    if (s === 2) {
      const a = docError(idDoc, false, "Pièce d'identité"); if (a) e.idDoc = a;
      const b = docError(selfie, false, "Selfie"); if (b) e.selfie = b;
      const c = docError(ticket, false, "Billet d'avion"); if (c) e.ticket = c;
    }
    if (s === 3) {
      if (!v.terms) e.terms = "Vous devez accepter les conditions d'utilisation.";
      if (!v.privacy) e.privacy = "Vous devez accepter la politique de confidentialité.";
      if (!v.truth) e.truth = "Vous devez certifier l'exactitude de vos informations.";
    }
    return e;
  }
  const errs = { ...errorsFor(step), ...serverField };
  const show = (k: keyof Errors) => (tried[step] ? errs[k] ?? null : null);

  function next() {
    setTried((t) => ({ ...t, [step]: true }));
    if (Object.keys(errorsFor(step)).length) return;
    setStep(step + 1);
    setServerError(null);
    top.current?.scrollIntoView({ block: "start" });
  }
  function back() {
    setStep(step - 1);
    setServerError(null);
  }

  async function submit() {
    setTried((t) => ({ ...t, 3: true }));
    for (const s of [0, 1, 2, 3]) if (Object.keys(errorsFor(s)).length) { setStep(s); setTried((t) => ({ ...t, [s]: true })); return; }
    setBusy(true);
    setServerError(null);
    const sb = supabase();
    const email = v.email.trim().toLowerCase();
    const res = await sb.auth.signUp({
      email,
      password: v.password,
      options: {
        emailRedirectTo: `${window.location.origin}/connexion?espace=gp`,
        data: {
          account_type: "gp", first_name: v.first.trim(), last_name: v.last.trim(),
          phone: normalizePhone(v.phone, v.country), country: v.country, city: v.city.trim(), terms: true, privacy: true,
        },
      },
    });
    if (res.error) {
      setBusy(false);
      const m = res.error.message.toLowerCase();
      if (m.includes("already") || m.includes("registered")) { setServerField({ email: "Un compte existe déjà avec cette adresse e-mail. Connectez-vous." }); setStep(0); setTried((t) => ({ ...t, 0: true })); }
      else if (m.includes("fetch") || m.includes("network")) setServerError("Connexion au serveur impossible. Vérifiez votre connexion internet et réessayez.");
      else if (m.includes("password")) { setServerField({ password: "Mot de passe refusé par le serveur : choisissez-en un plus long ou plus complexe." }); setStep(0); setTried((t) => ({ ...t, 0: true })); }
      else if (m.includes("rate") || m.includes("too many")) setServerError("Trop de tentatives. Patientez quelques minutes avant de réessayer.");
      else setServerError(`Inscription impossible pour le moment. Détail technique : ${res.error.message}`);
      return;
    }
    if (res.data.user && (res.data.user.identities?.length ?? 1) === 0) {
      setBusy(false);
      setServerField({ email: "Un compte existe déjà avec cette adresse e-mail. Connectez-vous." });
      setStep(0); setTried((t) => ({ ...t, 0: true }));
      return;
    }
    // Sans session (confirmation d'e-mail exigée), les documents ne peuvent pas être envoyés :
    // le dossier se dépose alors à la première connexion, depuis « Mon dossier GP ».
    if (!res.data.session || !res.data.user) {
      setBusy(false);
      setDone({ confirmEmail: true, dossierSent: false, problem: null });
      return;
    }
    const uid = res.data.user.id;
    if (photo) { try { await saveAvatar(sb, uid, photo); } catch { /* facultatif */ } }
    let problem: string | null = null;
    try {
      const stamp = Date.now();
      const up = async (f: File, label: string) => {
        const path = `${uid}/${stamp}-${label}.${docExt(f)}`;
        const { error } = await sb.storage.from("identity").upload(path, f, { upsert: false });
        if (error) throw new Error(`Envoi du document impossible : ${error.message}`);
        return path;
      };
      const pId = idDoc ? await up(idDoc, "identite") : null;
      const pSelfie = selfie ? await up(selfie, "selfie") : null;
      const pTicket = ticket ? await up(ticket, "billet") : null;
      const { error } = await sb.rpc("gp_submit", {
        p_kind: v.kind, p_business: v.business.trim() || null,
        p_company: v.kind === "company_member" ? v.company.trim() : null,
        p_manager_email: v.kind === "company_member" ? v.manager.trim() : null,
        p_bio: v.bio.trim(), p_id_path: pId, p_selfie_path: pSelfie, p_ticket_path: pTicket,
      });
      if (error) throw new Error(error.message);
    } catch (e) {
      problem = (e as Error).message;
    }
    setBusy(false);
    setDone({ confirmEmail: false, dossierSent: problem === null, problem });
  }

  if (!slotReady) return <main className="muted">Chargement…</main>;

  if (done) {
    return (
      <main className="stack">
        <div className="card success">
          {done.confirmEmail ? <MailCheck size={44} aria-hidden="true" /> : <CheckCircle2 size={44} aria-hidden="true" />}
          <h1>{done.confirmEmail ? "Vérifiez votre e-mail" : done.dossierSent ? "Dossier envoyé" : "Compte créé"}</h1>
          {done.confirmEmail && (
            <p>
              Un message de confirmation a été envoyé à <strong>{v.email.trim()}</strong>. Cliquez sur le lien, connectez-vous,
              puis déposez votre dossier (informations et documents) depuis « Mon dossier GP ». Votre compte n&apos;est pas encore validé.
            </p>
          )}
          {!done.confirmEmail && done.dossierSent && (
            <p>Merci {v.first.trim()}. Votre compte est créé et votre dossier est en attente de vérification par l&apos;équipe GP VOYAGE. Vous ne pourrez publier un trajet qu&apos;après validation.</p>
          )}
          {!done.confirmEmail && !done.dossierSent && (
            <>
              <p>Votre compte est créé, mais votre dossier n&apos;a pas pu être envoyé. Il n&apos;est pas en cours de vérification.</p>
              {done.problem && <div className="error" role="alert">{done.problem}</div>}
            </>
          )}
          {done.confirmEmail ? (
            <Link href="/connexion?espace=gp" className="btn">Aller à la connexion</Link>
          ) : (
            <button className="btn" onClick={() => router.push("/dossier-gp")}>{done.dossierSent ? "Suivre mon dossier" : "Réessayer l'envoi du dossier"}</button>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="stack">
      <div ref={top} />
      <Link href="/inscription" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <div>
        <h1>Compte Voyageur GP</h1>
        <p className="muted">Étape {step + 1} sur 4 : {STEPS[step]}. Votre compte sera vérifié avant toute publication de trajet.</p>
        <div className="steps" role="list" aria-label="Progression">
          {STEPS.map((s, i) => <span key={s} role="listitem" className={i <= step ? "step on" : "step"} aria-current={i === step ? "step" : undefined} title={s} />)}
        </div>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); step < 3 ? next() : submit(); }} noValidate className="stack form-card card">
        {step === 0 && (
          <>
            <h2>Photo de profil <span className="muted">(facultative)</span></h2>
            <AvatarPicker value={photo} onChange={setPhoto} busy={busy} />
            <h2>Informations personnelles</h2>
            <FormField id="first" label="Prénom" autoComplete="given-name" value={v.first} onChange={(e) => set("first", e.target.value)} error={show("first")} />
            <FormField id="last" label="Nom" autoComplete="family-name" value={v.last} onChange={(e) => set("last", e.target.value)} error={show("last")} />
            <FormField id="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={v.email} onChange={(e) => set("email", e.target.value)} error={show("email")} />
            <FormField id="phone" label="Numéro de téléphone" type="tel" inputMode="tel" autoComplete="tel" placeholder={`${DIAL[v.country]} 6 12 34 56 78`} hint={`Indicatif ${DIAL[v.country]} ajouté automatiquement si vous commencez par 0.`} value={v.phone} onChange={(e) => set("phone", e.target.value)} error={show("phone")} />
            <div className="ff">
              <label htmlFor="country">Pays</label>
              <select id="country" name="country" value={v.country} onChange={(e) => set("country", e.target.value as Country)}>
                {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <FormField id="city" label="Ville" autoComplete="address-level2" list="cities" value={v.city} onChange={(e) => set("city", e.target.value)} error={show("city")} />
            <datalist id="cities">{CITY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist>
            <PasswordField id="password" label="Mot de passe" autoComplete="new-password" value={v.password} onChange={(x) => set("password", x)} error={show("password")} showRules />
            <PasswordField id="confirm" label="Confirmation du mot de passe" autoComplete="new-password" value={v.confirm} onChange={(x) => set("confirm", x)} error={show("confirm")} />
          </>
        )}

        {step === 1 && (
          <>
            <h2>Profil professionnel</h2>
            <div className="ff">
              <label htmlFor="kind">Je suis</label>
              <select id="kind" name="kind" value={v.kind} onChange={(e) => set("kind", e.target.value as Values["kind"])}>
                <option value="independent">GP indépendant</option>
                <option value="company_member">Membre d&apos;une entreprise</option>
              </select>
            </div>
            <FormField id="business" label="Nom commercial (facultatif)" value={v.business} onChange={(e) => set("business", e.target.value)} maxLength={80} />
            {v.kind === "company_member" && (
              <>
                <FormField id="company" label="Nom de l'entreprise" value={v.company} onChange={(e) => set("company", e.target.value)} error={show("company")} maxLength={80} />
                <FormField id="manager" label="E-mail du responsable de l'entreprise" type="email" inputMode="email" autoCapitalize="none" value={v.manager} onChange={(e) => set("manager", e.target.value)} error={show("manager")} />
                <p className="muted" style={{ margin: 0 }}>L&apos;entreprise sera vérifiée par l&apos;administration ; aucun espace entreprise n&apos;est créé automatiquement.</p>
              </>
            )}
            <div className="ff">
              <label htmlFor="bio">Présentation professionnelle (20 à 1000 caractères)</label>
              <textarea id="bio" name="bio" value={v.bio} maxLength={1000} onChange={(e) => set("bio", e.target.value)} aria-invalid={show("bio") ? true : undefined} />
              {show("bio") && <span className="ff-err" role="alert">{show("bio")}</span>}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2>Documents</h2>
            <p className="muted" style={{ margin: 0 }}>Vos documents restent privés : seuls les administrateurs de GP VOYAGE peuvent les consulter. Image ou PDF, {DOC_MAX / 1024 / 1024} Mo maximum.</p>
            <div className="ff">
              <label htmlFor="idDoc">Pièce d&apos;identité (facultative pendant la phase de test)</label>
              <input id="idDoc" name="idDoc" type="file" accept="image/*,application/pdf" onChange={(e) => setIdDoc(e.target.files?.[0] ?? null)} />
              {idDoc && <span className="muted">{idDoc.name}</span>}
              {show("idDoc") && <span className="ff-err" role="alert">{show("idDoc")}</span>}
            </div>
            <div className="ff">
              <label htmlFor="selfie">Selfie (facultatif pendant la phase de test)</label>
              <input id="selfie" name="selfie" type="file" accept="image/*" capture="user" onChange={(e) => setSelfie(e.target.files?.[0] ?? null)} />
              {selfie && <span className="muted">{selfie.name}</span>}
              {show("selfie") && <span className="ff-err" role="alert">{show("selfie")}</span>}
            </div>
            <div className="ff">
              <label htmlFor="ticket">Billet d&apos;avion (facultatif, utile pour publier un trajet)</label>
              <input id="ticket" name="ticket" type="file" accept="image/*,application/pdf" onChange={(e) => setTicket(e.target.files?.[0] ?? null)} />
              {ticket && <span className="muted">{ticket.name}</span>}
              {show("ticket") && <span className="ff-err" role="alert">{show("ticket")}</span>}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2>Récapitulatif</h2>
            <dl className="dl">
              <dt>Nom</dt><dd>{v.first.trim()} {v.last.trim()}</dd>
              <dt>E-mail</dt><dd>{v.email.trim()}</dd>
              <dt>Téléphone</dt><dd>{normalizePhone(v.phone, v.country)}</dd>
              <dt>Ville</dt><dd>{v.city.trim()}, {v.country}</dd>
              <dt>Type de GP</dt><dd>{v.kind === "independent" ? "GP indépendant" : `Membre de ${v.company.trim()}`}</dd>
              <dt>Documents</dt><dd>Identité : {idDoc?.name ?? "non fournie"}<br />Selfie : {selfie?.name ?? "non fourni"}<br />Billet : {ticket?.name ?? "non fourni"}</dd>
            </dl>
            <button type="button" className="btn secondary" onClick={() => setStep(0)}>Modifier mes informations</button>
            {([
              ["terms", <>J&apos;accepte les <Link href="/conditions" target="_blank">conditions d&apos;utilisation</Link>.</>],
              ["privacy", <>J&apos;accepte la <Link href="/confidentialite" target="_blank">politique de confidentialité</Link>.</>],
              ["truth", <>Je certifie que ces informations et documents sont exacts et m&apos;appartiennent.</>],
            ] as const).map(([k, label]) => (
              <div className="ff" key={k}>
                <label className="check">
                  <input type="checkbox" name={k} checked={v[k]} onChange={(e) => set(k, e.target.checked)} aria-invalid={show(k) ? true : undefined} />
                  <span>{label}</span>
                </label>
                {show(k) && <span className="ff-err" role="alert">{show(k)}</span>}
              </div>
            ))}
          </>
        )}

        {serverError && <div className="error" role="alert">{serverError}</div>}
        <div className="stack">
          {step < 3 ? (
            <button className="btn">Continuer</button>
          ) : (
            <button className="btn" disabled={busy}>
              {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Envoi en cours…</> : "Créer mon compte et envoyer mon dossier"}
            </button>
          )}
          {step > 0 && <button type="button" className="btn secondary" onClick={back} disabled={busy}>Précédent</button>}
        </div>
      </form>
      <Link href="/connexion?espace=gp" className="text-link">J&apos;ai déjà un compte : me connecter</Link>
    </main>
  );
}
