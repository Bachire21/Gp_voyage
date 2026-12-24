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
import { useSlot } from "@/lib/useSlot";
import BrandMark from "@/components/BrandMark";

export default function Connexion() {
  const router = useRouter();
  const slotReady = useSlot("main");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errs, setErrs] = useState<{ email?: string; password?: string }>({});
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [user, setUser] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const { data } = await supabase().auth.getUser();
    if (data.user) {
      setUser(data.user.email ?? "");
      const { data: p } = await supabase().from("profiles").select("role, account_type").eq("id", data.user.id).single();
      return p;
    }
    setUser(null);
    return null;
  }

  useEffect(() => {
    // Ancien lien « Créer un compte » : l'inscription a désormais sa propre page.
    if (window.location.hash === "#inscription") {
      router.replace("/inscription");
      return;
    }
    refresh();
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const next: typeof errs = {};
    if (!email.trim()) next.email = "Adresse e-mail obligatoire.";
    else if (!emailOk(email)) next.email = "Adresse e-mail invalide.";
    if (!password) next.password = "Mot de passe obligatoire.";
    setErrs(next);
    if (next.email || next.password) return;
    setBusy(true);
    const res = await supabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (res.error) {
      setBusy(false);
      const m = res.error.message.toLowerCase();
      if (m.includes("confirm")) setMsg({ type: "error", text: "Adresse e-mail non confirmée. Cliquez sur le lien reçu par e-mail." });
      else if (m.includes("fetch")) setMsg({ type: "error", text: "Connexion au serveur impossible. Vérifiez votre connexion internet." });
      else setMsg({ type: "error", text: "E-mail ou mot de passe incorrect." });
      return;
    }
    const p = await refresh();
    setBusy(false);
    // Chaque espace a sa propre connexion : les comptes GP et administrateur ne s'ouvrent pas ici.
    if (p?.role === "admin" || p?.account_type === "gp") {
      await supabase().auth.signOut();
      setUser(null);
      setMsg({ type: "error", text: p?.role === "admin" ? "Ce compte est un compte administrateur : utilisez la connexion Administration." : "Ce compte est un compte Voyageur GP : utilisez la connexion Voyageur GP." });
      return;
    }
    // Redirection selon le rôle. Les espaces Client et GP n'existent pas encore : accueil en attendant.
    router.push("/");
  }

  if (!slotReady) return <main className="muted">Chargement…</main>;

  return (
    <div className="gate">
      <header className="gate-hero bgphoto">
        <BrandMark size={64} />
        <div className="gate-brand">GP VOYAGE</div>
        <p className="gate-tag">Voyagez • Envoyez • Connectez-vous</p>
      </header>
      <main className="gate-body">
        <div className="card gate-card stack">
          <div>
            <h1 style={{ margin: 0, fontSize: 24 }}>Bienvenue</h1>
            <p className="muted" style={{ margin: "4px 0 0" }}>Connectez-vous pour envoyer un colis et suivre vos demandes.</p>
          </div>
          {user && (
            <div className="notice stack">
              <span>Vous êtes déjà connecté avec <strong>{user}</strong>. Pour utiliser un autre compte, connectez-vous ci-dessous : la session actuelle sera remplacée.</span>
              <Link href="/profil" className="btn secondary">Rester avec ce compte</Link>
            </div>
          )}
          <form className="stack" onSubmit={submit} noValidate>
            <FormField id="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
            <PasswordField id="password" label="Mot de passe" autoComplete="current-password" value={password} onChange={setPassword} error={errs.password} />
            {msg && <div className={msg.type} role="alert">{msg.text}</div>}
            <button className="btn" disabled={busy}>
              {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Connexion…</> : "Se connecter"}
            </button>
            <Link href="/mot-de-passe-oublie" className="text-link">Mot de passe oublié ?</Link>
          </form>
          <div className="or" role="separator"><span>ou</span></div>
          <GoogleButton />
        </div>
        <Link href="/inscription" className="btn secondary">Pas encore de compte ? Créer un compte</Link>
        <div className="gate-links">
          <Link href="/gp/connexion" className="text-link">Vous êtes Voyageur GP ? Connexion GP</Link>
          <Link href="/" className="text-link">Retour à l&apos;accueil</Link>
        </div>
      </main>
    </div>
  );
}
