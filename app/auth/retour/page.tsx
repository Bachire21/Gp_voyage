"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

// Page d'arrivée après Google : Supabase échange le code contre une session, puis on redirige selon le rôle.
export default function RetourAuth() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const url = new URL(window.location.href);
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const err = url.searchParams.get("error") ?? hash.get("error");
      if (err) {
        const code = url.searchParams.get("error_code") ?? hash.get("error_code") ?? err;
        setError(
          err === "access_denied"
            ? "Connexion annulée. Vous pouvez réessayer quand vous voulez."
            : code.includes("unexpected") || (url.searchParams.get("error_description") ?? "").includes("saving new user")
              ? "Votre compte n'a pas pu être créé. Réessayez ou inscrivez-vous avec votre adresse e-mail."
              : "Connexion avec Google impossible. Réessayez."
        );
        return;
      }
      const sb = supabase();
      // getSession attend la fin de l'échange du code présent dans l'adresse.
      const { data } = await sb.auth.getSession();
      if (!data.session) {
        setError("Connexion impossible : la session n'a pas pu être ouverte. Réessayez.");
        return;
      }
      const { data: p } = await sb.from("profiles").select("role, account_type").eq("id", data.session.user.id).single();
      // Les espaces Client et GP n'existent pas encore : accueil en attendant.
      if (p?.role === "admin" || p?.account_type === "gp") {
        await sb.auth.signOut();
        setError(p?.role === "admin" ? "Ce compte est un compte administrateur : utilisez la connexion Administration (/admin/connexion)." : "Ce compte est un compte Voyageur GP : utilisez l’onglet Voyageur GP de la page de connexion.");
        return;
      }
      router.replace("/");
    })();
  }, [router]);

  return (
    <main className="stack" style={{ alignItems: "center", textAlign: "center", paddingTop: 48 }}>
      {error ? (
        <>
          <h1>Connexion impossible</h1>
          <div className="error" role="alert">{error}</div>
          <Link href="/connexion" className="btn">Retour à la connexion</Link>
        </>
      ) : (
        <>
          <Loader2 size={36} className="spin" aria-hidden="true" />
          <p role="status">Connexion en cours…</p>
        </>
      )}
    </main>
  );
}
