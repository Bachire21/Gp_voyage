"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    // Google gère toute l'authentification : l'application ne voit jamais le mot de passe Google.
    // Supabase vérifie le jeton côté serveur, puis nous renvoie sur /auth/retour avec une session.
    const { data, error: err } = await supabase().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/retour`,
        queryParams: { prompt: "select_account" },
        skipBrowserRedirect: true,
      },
    });
    if (err || !data?.url) {
      setBusy(false);
      setError("Connexion avec Google impossible pour le moment. Réessayez.");
      return;
    }
    // Si Google n'est pas activé côté Supabase, l'adresse répond par une erreur : on l'annonce
    // clairement au lieu d'envoyer le visiteur sur une page technique.
    try {
      const probe = await fetch(data.url, { redirect: "manual" });
      if (probe.type !== "opaqueredirect" && probe.status >= 400) {
        setBusy(false);
        setError("La connexion avec Google n'est pas encore activée sur ce site. Utilisez votre adresse e-mail.");
        return;
      }
    } catch {
      /* contrôle impossible (réseau, CORS) : on laisse le navigateur continuer */
    }
    window.location.assign(data.url);
  }

  return (
    <div className="stack google-block">
      <button type="button" className="btn google" onClick={go} disabled={busy}>
        {busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : <GoogleG />}
        <span>Continuer avec Google</span>
      </button>
      {error && <div className="error" role="alert">{error}</div>}
      <p className="muted google-note">
        En continuant, vous acceptez les <Link href="/conditions" target="_blank">conditions d&apos;utilisation</Link> et la{" "}
        <Link href="/confidentialite" target="_blank">politique de confidentialité</Link>. Un compte Client est créé si vous n&apos;en avez pas encore.
      </p>
    </div>
  );
}
