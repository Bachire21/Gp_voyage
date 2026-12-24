"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Plane } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { emailOk } from "@/lib/validation";
import FormField from "@/components/FormField";
import PasswordField from "@/components/PasswordField";
import BrandMark from "@/components/BrandMark";

// Connexion de l'espace Voyageur GP : session indépendante de celle du client (autre onglet possible).
export default function GpConnexion() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errs, setErrs] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const next: typeof errs = {};
    if (!email.trim()) next.email = "Adresse e-mail obligatoire.";
    else if (!emailOk(email)) next.email = "Adresse e-mail invalide.";
    if (!password) next.password = "Mot de passe obligatoire.";
    setErrs(next);
    if (next.email || next.password) return;
    setBusy(true);
    const sb = supabase();
    const res = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (res.error || !res.data.user) {
      setBusy(false);
      const m = res.error?.message.toLowerCase() ?? "";
      setError(m.includes("confirm") ? "Adresse e-mail non confirmée. Cliquez sur le lien reçu par e-mail." : m.includes("fetch") ? "Connexion au serveur impossible. Vérifiez votre connexion internet." : "E-mail ou mot de passe incorrect.");
      return;
    }
    const { data: p } = await sb.from("profiles").select("account_type, role").eq("id", res.data.user.id).maybeSingle();
    if (p?.account_type !== "gp" || p?.role === "admin") {
      await sb.auth.signOut();
      setBusy(false);
      setError("Ce compte n'est pas un compte Voyageur GP. Utilisez la connexion Client.");
      return;
    }
    router.replace("/gp");
  }

  return (
    <div className="gate">
      <header className="gate-hero bgphoto">
        <BrandMark size={64} />
        <div className="gate-brand">GP VOYAGE</div>
        <div className="gate-badge"><Plane size={16} aria-hidden="true" /> Espace Voyageur GP</div>
      </header>
      <main className="gate-body">
        <form className="card gate-card stack" onSubmit={submit} noValidate>
          <h1 style={{ margin: 0, fontSize: 22 }}>Connexion Voyageur GP</h1>
          <FormField id="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
          <PasswordField id="password" label="Mot de passe" autoComplete="current-password" value={password} onChange={setPassword} error={errs.password} />
          {error && <div className="error" role="alert">{error}</div>}
          <button className="btn" disabled={busy}>
            {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Connexion…</> : "Se connecter"}
          </button>
          <Link href="/mot-de-passe-oublie" className="text-link">Mot de passe oublié ?</Link>
        </form>
        <Link href="/inscription/gp" className="btn secondary">Devenir Voyageur GP</Link>
        <Link href="/connexion" className="text-link">Vous êtes client ? Connexion Client</Link>
      </main>
      <footer className="gate-foot">© GP VOYAGE · Maroc ↔ Sénégal</footer>
    </div>
  );
}
