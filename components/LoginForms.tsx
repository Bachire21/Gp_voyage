"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { emailOk } from "@/lib/validation";
import FormField from "@/components/FormField";
import PasswordField from "@/components/PasswordField";
import GoogleButton from "@/components/GoogleButton";

function useLoginFields() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errs, setErrs] = useState<{ email?: string; password?: string }>({});
  const check = () => {
    const next: typeof errs = {};
    if (!email.trim()) next.email = "Adresse e-mail obligatoire.";
    else if (!emailOk(email)) next.email = "Adresse e-mail invalide.";
    if (!password) next.password = "Mot de passe obligatoire.";
    setErrs(next);
    return !next.email && !next.password;
  };
  return { email, setEmail, password, setPassword, errs, check };
}

function authError(m: string) {
  m = m.toLowerCase();
  if (m.includes("confirm")) return "Adresse e-mail non confirmée. Cliquez sur le lien reçu par e-mail.";
  if (m.includes("fetch")) return "Connexion au serveur impossible. Vérifiez votre connexion internet.";
  return "E-mail ou mot de passe incorrect.";
}

// Connexion Client (session « main »).
export function ClientLoginForm() {
  const router = useRouter();
  const f = useLoginFields();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);

  // Confidentialité : la page de connexion n'affiche jamais l'adresse e-mail d'une session ouverte.
  // Un client déjà connecté est renvoyé à l'accueil ; une session d'un autre type (GP, admin) est fermée silencieusement dans cet espace.
  useEffect(() => {
    if (window.location.hash === "#inscription") { router.replace("/inscription"); return; }
    (async () => {
      const { data } = await supabase().auth.getUser();
      if (!data.user) { setChecking(false); return; }
      const { data: p } = await supabase().from("profiles").select("role, account_type").eq("id", data.user.id).maybeSingle();
      if (p && p.role !== "admin" && p.account_type !== "gp") { router.replace("/"); return; }
      await supabase().auth.signOut();
      setChecking(false);
    })().catch(() => setChecking(false));
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!f.check()) return;
    setBusy(true);
    const res = await supabase().auth.signInWithPassword({ email: f.email.trim().toLowerCase(), password: f.password });
    if (res.error || !res.data.user) { setBusy(false); setMsg(authError(res.error?.message ?? "")); return; }
    const { data: p } = await supabase().from("profiles").select("role, account_type").eq("id", res.data.user.id).maybeSingle();
    if (p?.role === "admin" || p?.account_type === "gp") {
      await supabase().auth.signOut();
      setBusy(false);
      setMsg(p?.role === "admin" ? "Ce compte est un compte administrateur : utilisez la connexion Administration." : "Ce compte est un compte Voyageur GP : choisissez l'onglet « Voyageur GP » ci-dessus.");
      return;
    }
    router.push("/");
  }

  if (checking) return <span className="muted">Chargement…</span>;
  return (
    <>
      <div>
        <h1 style={{ margin: 0, fontSize: 24 }}>Bienvenue</h1>
        <p className="muted" style={{ margin: "4px 0 0" }}>Connectez-vous pour envoyer un colis et suivre vos demandes.</p>
      </div>
      <form className="stack" onSubmit={submit} noValidate>
        <FormField id="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={f.email} onChange={(e) => f.setEmail(e.target.value)} error={f.errs.email} />
        <PasswordField id="password" label="Mot de passe" autoComplete="current-password" value={f.password} onChange={f.setPassword} error={f.errs.password} />
        {msg && <div className="error" role="alert">{msg}</div>}
        <button className="btn" disabled={busy}>
          {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Connexion…</> : "Se connecter"}
        </button>
        <Link href="/mot-de-passe-oublie" className="text-link">Mot de passe oublié ?</Link>
      </form>
      <div className="or" role="separator"><span>ou</span></div>
      <GoogleButton />
    </>
  );
}

// Connexion Voyageur GP (session « gp », indépendante de celle du client).
export function GpLoginForm() {
  const router = useRouter();
  const f = useLoginFields();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!f.check()) return;
    setBusy(true);
    const sb = supabase();
    const res = await sb.auth.signInWithPassword({ email: f.email.trim().toLowerCase(), password: f.password });
    if (res.error || !res.data.user) { setBusy(false); setError(authError(res.error?.message ?? "")); return; }
    const { data: p } = await sb.from("profiles").select("account_type, role").eq("id", res.data.user.id).maybeSingle();
    if (p?.account_type !== "gp" || p?.role === "admin") {
      await sb.auth.signOut();
      setBusy(false);
      setError("Ce compte n'est pas un compte Voyageur GP. Choisissez l'onglet « Client ».");
      return;
    }
    router.replace("/gp");
  }

  return (
    <>
      <div>
        <h1 style={{ margin: 0, fontSize: 24 }}>Espace Voyageur GP</h1>
        <p className="muted" style={{ margin: "4px 0 0" }}>Connectez-vous pour publier vos trajets et gérer vos colis.</p>
      </div>
      <form className="stack" onSubmit={submit} noValidate>
        <FormField id="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={f.email} onChange={(e) => f.setEmail(e.target.value)} error={f.errs.email} />
        <PasswordField id="password" label="Mot de passe" autoComplete="current-password" value={f.password} onChange={f.setPassword} error={f.errs.password} />
        {error && <div className="error" role="alert">{error}</div>}
        <button className="btn" disabled={busy}>
          {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Connexion…</> : "Se connecter"}
        </button>
        <Link href="/mot-de-passe-oublie" className="text-link">Mot de passe oublié ?</Link>
      </form>
    </>
  );
}
