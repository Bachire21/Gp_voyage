"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHead } from "@/components/admin/ui";
import { PrefsPicker } from "@/components/Prefs";
import Toggle from "@/components/Toggle";
import { rpcAdmin } from "@/lib/admin";

// Paramètres de la plateforme. Chaque réglage est enregistré par une fonction réservée aux administrateurs ;
// l'interrupteur ne change qu'après la réponse du serveur.
export default function Parametres() {
  const [docs, setDocs] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    rpcAdmin<{ gp_docs_required: boolean }>("admin_settings_get").then((s) => setDocs(!!s.gp_docs_required)).catch(() => setFailed(true));
  }, []);

  async function change(v: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      await rpcAdmin("admin_set_gp_docs_required", { p_value: v });
      setDocs(v);
      setMsg({ type: "ok", text: v ? "Les documents d'identité sont maintenant obligatoires pour les nouveaux GP." : "Les documents d'identité sont maintenant facultatifs (phase de test)." });
    } catch (e) {
      setMsg({ type: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <PageHead title="Paramètres" sub="Règles de la plateforme et préférences d'affichage" />
      {failed && <div className="error" role="alert">Impossible de charger les paramètres. Vérifiez que les scripts 009 et 014 ont été exécutés.</div>}
      {!failed && docs === null && <span className="muted">Chargement…</span>}
      {docs !== null && (
        <div className="card stack">
          <Toggle
            id="docs-required"
            label="Documents d'identité obligatoires pour devenir GP"
            hint="À activer avant le lancement public. Désactivé pendant la phase de test."
            checked={docs}
            disabled={busy}
            onChange={change}
          />
        </div>
      )}
      {msg && <div className={msg.type === "ok" ? "notice" : "error"} role={msg.type === "ok" ? "status" : "alert"}>{msg.text}</div>}
      <PrefsPicker />
      <div className="card stack">
        <strong>Bannière d&apos;accueil</strong>
        <span className="muted">Images, textes et durée de défilement se gèrent dans la gestion du contenu.</span>
        <Link href="/admin/contenu" className="btn secondary">Gestion du contenu</Link>
      </div>
    </div>
  );
}
