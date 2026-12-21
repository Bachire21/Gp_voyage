"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";

export type Space = "visitor" | "client" | "gp" | "admin";

// Espace de la personne connectée (affichage et redirections ; les droits réels sont contrôlés par la base).
// `known` reste faux tant que le profil n'est pas lu, pour éviter de rediriger trop tôt.
export function useSpace(): { space: Space; known: boolean } {
  const { user, ready } = useAuthGate();
  const uid = user?.id ?? null;
  const [st, setSt] = useState<{ uid: string | null; space: Space } | null>(null);

  useEffect(() => {
    if (!ready) return;
    if (!uid) { setSt({ uid: null, space: "visitor" }); return; }
    let alive = true;
    supabase().from("profiles").select("role, account_type").eq("id", uid).maybeSingle().then(({ data }: { data: { role: string; account_type: string } | null }) => {
      if (!alive) return;
      setSt({ uid, space: data?.role === "admin" ? "admin" : data?.account_type === "gp" ? "gp" : "client" });
    });
    return () => { alive = false; };
  }, [ready, uid]);

  const known = ready && st !== null && st.uid === uid;
  return { space: known ? st!.space : "visitor", known };
}
