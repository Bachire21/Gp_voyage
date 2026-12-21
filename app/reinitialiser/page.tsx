"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { passwordOk } from "@/lib/validation";
import PasswordField from "@/components/PasswordField";

// Arrivée depuis le lien reçu par e-mail : Supabase ouvre une session de récupération, puis on choisit le mot de passe.
export default function Reinitialiser() {
  const [state, setState] = useState<"wait" | "form" | "invalid" | "done">("wait");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errs, setErrs] = useState<{ pw?: string; confirm?: string }>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [reason, setReason] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const sb = supabase();
    const { data: sub } = sb.auth.onAuthStateChange((ev: string, session: unknown) => {
      if (alive && session && (ev === "PASSWORD_RECOVERY" || ev === "SIGNED_IN")) setState("form");
    });
    (async () => {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const urlErr = url.searchParams.get("error_description") ?? hash.get("error_description");
      if (urlErr) { setReason(urlErr.replace(/\+/g, " ")); setState("invalid"); return; }
      let { data } = await sb.auth.getSession();
      const code = url.searchParams.get("code");
      if (!data.session && code) {
        // Le client a peut-être déjà essayé l'échange : on laisse un court délai, puis on réessaie nous-mêmes.
        await new Promise((r) => setTimeout(r, 800));
        data = (await sb.auth.getSession()).data;
        if (!data.session) {
          const ex = await sb.auth.exchangeCodeForSession(code);
          if (ex.error) setReason(ex.error.message);
          else data = (await sb.auth.getSession()).data;
        }
      }
      if (!alive) return;
      if (data.session) setState("form");
      else {
        if (!code) setReason("Aucun code dans l'adresse.");
        setState((s) => (s === "wait" ? "invalid" : s));
      }
    })();
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const n: typeof errs = {};
    if (!passwordOk(pw)) n.pw = "Mot de passe trop faible : suivez les critères ci-dessous.";
    if (confirm !== pw) n.confirm = "Les deux mots de passe ne correspondent pas.";
    setErrs(n);
    if (n.pw || n.confirm) return;
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setErr(error.message.toLowerCase().includes("different") ? "Choisissez un mot de passe différent de l'ancien." : `Changement impossible : ${error.message}`);
    else setState("done");
  }

  if (state === "wait") return <main className="stack" style={{ alignItems: "center", paddingTop: 48 }}><Loader2 size={36} className="spin" aria-hidden="true" /></main>;
  if (state === "invalid") return (
    <main className="stack">
      <h1>Lien invalide ou expiré</h1>
      <div className="error" role="alert">Ce lien n&apos;est plus valable. Ouvrez-le dans le navigateur où vous avez fait la demande, ou redemandez-en un.{reason && <><br /><small>Détail technique : {reason}</small></>}</div>
      <Link href="/mot-de-passe-oublie" className="btn">Demander un nouveau lien</Link>
    </main>
  );
  if (state === "done") return (
    <main className="stack">
      <div className="card success">
        <CheckCircle2 size={44} aria-hidden="true" />
        <h1>Mot de passe enregistré</h1>
        <p>Vous pouvez maintenant vous connecter avec votre e-mail et ce mot de passe.</p>
        <Link href="/admin/connexion" className="btn">Connexion administrateur</Link>
        <Link href="/connexion" className="btn secondary">Connexion normale</Link>
      </div>
    </main>
  );
  return (
    <main className="stack">
      <h1>Nouveau mot de passe</h1>
      <form className="card stack" onSubmit={submit} noValidate>
        <PasswordField id="pw" label="Nouveau mot de passe" autoComplete="new-password" value={pw} onChange={setPw} error={errs.pw} showRules />
        <PasswordField id="confirm" label="Confirmation" autoComplete="new-password" value={confirm} onChange={setConfirm} error={errs.confirm} />
        {err && <div className="error" role="alert">{err}</div>}
        <button className="btn" disabled={busy}>{busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : "Enregistrer le mot de passe"}</button>
      </form>
    </main>
  );
}
