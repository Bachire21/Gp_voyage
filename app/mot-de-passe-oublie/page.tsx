"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { emailOk } from "@/lib/validation";
import FormField from "@/components/FormField";

export default function MotDePasseOublie() {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!emailOk(email)) { setErr("Adresse e-mail invalide."); return; }
    setBusy(true);
    const { error } = await supabase().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/reinitialiser` });
    setBusy(false);
    const m = error?.message.toLowerCase() ?? "";
    if (m.includes("fetch")) setErr("Connexion au serveur impossible. Vérifiez votre connexion internet.");
    else if (m.includes("rate") || m.includes("seconds") || m.includes("too many")) setErr("Trop de demandes. Patientez quelques minutes avant de réessayer.");
    else if (error) setErr(`Envoi impossible pour le moment. Détail technique : ${error.message}`);
    else setSent(true); // message volontairement neutre : on ne révèle pas si l'adresse existe
  }

  if (sent) return (
    <main className="stack">
      <div className="card success">
        <MailCheck size={44} aria-hidden="true" />
        <h1>Vérifiez votre e-mail</h1>
        <p>Si un compte existe avec <strong>{email.trim()}</strong>, un lien pour choisir un mot de passe vient d&apos;être envoyé. Ouvrez-le dans ce même navigateur. Pensez à regarder les courriers indésirables.</p>
        <Link href="/connexion" className="btn">Retour à la connexion</Link>
      </div>
    </main>
  );

  return (
    <main className="stack">
      <Link href="/connexion" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <h1>Mot de passe oublié</h1>
      <p className="muted">Saisissez votre adresse e-mail : vous recevrez un lien pour choisir un nouveau mot de passe (ou en créer un si vous vous connectiez avec Google).</p>
      <form className="card stack" onSubmit={submit} noValidate>
        <FormField id="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
        {err && <div className="error" role="alert">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : "Envoyer le lien"}</button>
      </form>
    </main>
  );
}
