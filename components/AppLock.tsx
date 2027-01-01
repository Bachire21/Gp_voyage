"use client";

import { useCallback, useEffect, useState } from "react";
import { Fingerprint, LogOut } from "lucide-react";
import BrandMark from "@/components/BrandMark";
import { supabase } from "@/lib/supabase";
import { disableLock, getLock, isUnlocked, markHidden, relockIfAway, unlock } from "@/lib/applock";
import { tr } from "@/lib/i18n";

// Écran de verrouillage : affiché tant que l'empreinte n'a pas été validée, si le verrouillage est activé pour le compte connecté.
export default function AppLock({ uid }: { uid: string | undefined }) {
  const [locked, setLocked] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const evaluate = useCallback(() => {
    const s = getLock();
    setLocked(!!uid && !!s && s.uid === uid && !isUnlocked());
  }, [uid]);

  useEffect(() => { evaluate(); }, [evaluate]);
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") markHidden();
      else if (relockIfAway()) evaluate();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [evaluate]);

  const go = useCallback(async () => {
    setBusy(true); setFailed(false);
    const ok = await unlock();
    setBusy(false);
    if (ok) setLocked(false); else setFailed(true);
  }, []);

  if (!locked) return null;
  return (
    <div className="applock" role="dialog" aria-modal="true" aria-label={tr("Application verrouillée")}>
      <BrandMark size={72} />
      <h1>{tr("Application verrouillée")}</h1>
      <p className="muted">{tr("Utilisez votre empreinte ou le code de votre téléphone pour continuer.")}</p>
      <button type="button" className="btn applock-btn" onClick={go} disabled={busy}>
        <Fingerprint size={22} aria-hidden="true" />&nbsp;{tr("Déverrouiller")}
      </button>
      {failed && <div className="error" role="alert">{tr("Déverrouillage impossible. Réessayez.")}</div>}
      <button type="button" className="text-link" onClick={async () => { disableLock(); await supabase().auth.signOut(); window.location.assign("/connexion"); }}>
        <LogOut size={16} aria-hidden="true" />&nbsp;{tr("Me déconnecter")}
      </button>
    </div>
  );
}
