"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LockKeyhole, Loader2, ScrollText, ShieldCheck, UserCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { fetchIsAdmin } from "@/lib/admin";
import { emailOk } from "@/lib/validation";
import FormField from "@/components/FormField";
import PasswordField from "@/components/PasswordField";
import Logo from "@/components/Logo";

// Connexion réservée à l'administration : pas d'inscription, pas de Google.
// Un compte sans rôle administrateur est immédiatement déconnecté.
export default function AdminConnexion() {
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
      setError(m.includes("fetch") ? "Connexion au serveur impossible. Vérifiez votre connexion internet." : "E-mail ou mot de passe incorrect.");
      return;
    }
    const admin = await fetchIsAdmin(res.data.user.id).catch(() => false);
    if (!admin) {
      await sb.auth.signOut();
      setBusy(false);
      setError("Ce compte n'a pas accès à l'administration.");
      return;
    }
    router.replace("/admin");
  }

  return (
    <div className="gate">
      <header className="gate-hero">
        <Logo size={64} light />
        <div className="gate-badge"><ShieldCheck size={16} aria-hidden="true" /> Espace Administration</div>
      </header>
      <main className="gate-body">
        <form className="card gate-card stack" onSubmit={submit} noValidate>
          <h1 style={{ margin: 0, fontSize: 22 }}>Connexion administrateur</h1>
          <FormField id="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
          <PasswordField id="password" label="Mot de passe" autoComplete="current-password" value={password} onChange={setPassword} error={errs.password} />
          {error && <div className="error" role="alert">{error}</div>}
          <button className="btn" disabled={busy}>
            {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Connexion…</> : <><LockKeyhole size={18} aria-hidden="true" />&nbsp;Se connecter</>}
          </button>
          <Link href="/mot-de-passe-oublie" className="text-link">Mot de passe oublié ou jamais créé ?</Link>
        </form>
        <ul className="gate-points" aria-label="Ce que vous pouvez faire ici">
          <li><UserCheck size={16} aria-hidden="true" /> Valider les comptes des voyageurs GP</li>
          <li><ScrollText size={16} aria-hidden="true" /> Chaque décision est enregistrée dans l&apos;historique</li>
          <li><LockKeyhole size={16} aria-hidden="true" /> Accès réservé : les comptes sans droit administrateur sont refusés</li>
        </ul>
        <Link href="/" className="text-link">Retour au site</Link>
      </main>
      <footer className="gate-foot">© GP VOYAGE · Maroc ↔ Sénégal</footer>
    </div>
  );
}
