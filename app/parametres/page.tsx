"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useMyProfile, MyPrivate } from "@/lib/useMyProfile";
import { passwordOk } from "@/lib/validation";
import PasswordField from "@/components/PasswordField";
import Toggle from "@/components/Toggle";
import { disableLock, enableLock, getLock, lockSupported } from "@/lib/applock";
import ConfirmDialog from "@/components/ConfirmDialog";
import { tr } from "@/lib/i18n";
import { PrefsPicker } from "@/components/Prefs";

type BoolKey = "notif_enabled" | "notif_parcels" | "notif_bookings" | "show_location" | "show_member_since";

export default function Parametres() {
  const { user, profile, priv, error, loading, reload } = useMyProfile();
  const [saving, setSaving] = useState<BoolKey | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  // mot de passe
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [pwErr, setPwErr] = useState<{ cur?: string; pw?: string; pw2?: string }>({});
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  // sessions
  const [confirm, setConfirm] = useState<null | "all" | "others" | "here">(null);
  const [outBusy, setOutBusy] = useState(false);
  const [lockOk, setLockOk] = useState(false);
  const [lockOn, setLockOn] = useState(false);
  const [lockMsg, setLockMsg] = useState<string | null>(null);
  useEffect(() => { lockSupported().then(setLockOk); setLockOn(!!getLock()); }, []);

  useEffect(() => {
    // Atteindre directement une section (#securite, #notifications…) une fois la page chargée.
    if (!loading && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [loading]);

  if (loading) return <main className="muted">{tr("Chargement…")}</main>;
  if (error || !profile || !user) return <main><div className="error" role="alert">{error ?? "Profil introuvable."}</div></main>;

  const hasPassword = (user.app_metadata?.providers as string[] | undefined)?.includes("email") ?? false;
  const p: MyPrivate = priv ?? {
    phone: null, first_name: null, last_name: null, country: null, city: null,
    notif_enabled: true, notif_parcels: true, notif_bookings: true, show_location: false, show_member_since: true,
  };

  async function setFlag(key: BoolKey, value: boolean) {
    if (!user) return;
    setSaving(key);
    setToast(null);
    // L'interrupteur ne change qu'après confirmation du serveur.
    const { data, error: err } = await supabase().from("profile_private").update({ [key]: value }).eq("user_id", user.id).select("user_id");
    if (err || !data || data.length === 0) setToast({ type: "error", text: "Modification non enregistrée. Réessayez." });
    else {
      await reload();
      setToast({ type: "ok", text: "Modification enregistrée." });
    }
    setSaving(null);
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setPwMsg(null);
    const errs: typeof pwErr = {};
    if (hasPassword && !cur) errs.cur = "Saisissez votre mot de passe actuel.";
    if (!pw) errs.pw = "Nouveau mot de passe obligatoire.";
    else if (!passwordOk(pw)) errs.pw = "Mot de passe trop faible : 8 caractères, une majuscule, une minuscule, un chiffre.";
    if (pw && pw2 !== pw) errs.pw2 = "Les deux mots de passe ne correspondent pas.";
    setPwErr(errs);
    if (errs.cur || errs.pw || errs.pw2) return;
    setPwBusy(true);
    const sb = supabase();
    if (hasPassword) {
      const chk = await sb.auth.signInWithPassword({ email: user.email ?? "", password: cur });
      if (chk.error) {
        setPwBusy(false);
        setPwErr({ cur: "Mot de passe actuel incorrect." });
        return;
      }
    }
    const { error: err } = await sb.auth.updateUser({ password: pw });
    setPwBusy(false);
    if (err) {
      const m = err.message.toLowerCase();
      setPwMsg({
        type: "error",
        text: m.includes("different") || m.includes("same")
          ? "Le nouveau mot de passe doit être différent de l'ancien."
          : "Mot de passe non modifié. Réessayez.",
      });
      return;
    }
    setCur(""); setPw(""); setPw2("");
    setPwMsg({ type: "ok", text: "Mot de passe modifié." });
  }

  async function signOut(scope: "global" | "others" | "local") {
    setOutBusy(true);
    const { error: err } = await supabase().auth.signOut({ scope });
    setOutBusy(false);
    if (err) {
      setConfirm(null);
      setToast({ type: "error", text: "Déconnexion impossible pour le moment. Réessayez." });
      return;
    }
    if (scope === "others") {
      setConfirm(null);
      setToast({ type: "ok", text: "Vos autres appareils sont déconnectés." });
    } else window.location.assign("/");
  }

  const disabledAll = saving !== null;

  return (
    <main className="stack">
      <Link href="/profil" className="back"><ArrowLeft size={20} aria-hidden="true" /> {tr("Retour")}</Link>
      <h1>{tr("Paramètres")}</h1>
      {toast && <div className={toast.type} role={toast.type === "error" ? "alert" : "status"}>{toast.text}</div>}

      <PrefsPicker />

      <section className="card stack" id="compte">
        <h2>{tr("Compte")}</h2>
        <div className="kv"><span className="muted">{tr("Adresse e-mail")}</span><span>{user.email}</span></div>
        <div className="kv"><span className="muted">{tr("Téléphone")}</span><span>{p.phone ?? tr("Non renseigné")}</span></div>
        <Link href="/profil/modifier" className="btn secondary">{tr("Modifier mes informations")}</Link>
        <span className="muted">{tr("La modification de l'adresse e-mail sera disponible prochainement.")}</span>
      </section>

      <section className="card stack" id="notifications">
        <h2>{tr("Notifications")}</h2>
        <Toggle id="n1" label={tr("Activer les notifications")} checked={p.notif_enabled} disabled={disabledAll} onChange={(v) => setFlag("notif_enabled", v)} />
        <Toggle id="n2" label={tr("Colis")} hint={tr("Demandes reçues, colis livrés, demandes refusées.")} checked={p.notif_parcels} disabled={disabledAll || !p.notif_enabled} onChange={(v) => setFlag("notif_parcels", v)} />
        <Toggle id="n3" label={tr("Réservations")} hint={tr("Demandes acceptées par un voyageur.")} checked={p.notif_bookings} disabled={disabledAll || !p.notif_enabled} onChange={(v) => setFlag("notif_bookings", v)} />
        <span className="muted">{tr("Elles s'affichent dans la cloche de l'application. Les e-mails et notifications sur le téléphone ne sont pas encore disponibles.")}</span>
      </section>

      <section className="card stack" id="confidentialite">
        <h2>{tr("Confidentialité")}</h2>
        <Toggle id="c1" label={tr("Afficher ma ville et mon pays")} hint={tr("Visible sur mon profil public.")} checked={p.show_location} disabled={disabledAll} onChange={(v) => setFlag("show_location", v)} />
        <Toggle id="c2" label={tr("Afficher ma date d'inscription")} hint={tr("Visible sur mon profil public.")} checked={p.show_member_since} disabled={disabledAll} onChange={(v) => setFlag("show_member_since", v)} />
        <span className="muted">{tr("Votre nom, votre photo et votre présentation sont publics. Votre e-mail et votre téléphone ne le sont jamais.")}</span>
        <Link href={`/profil/${profile.id}`} className="inline-link">{tr("Voir mon profil public")}</Link>
      </section>

      <section className="card stack" id="securite">
        <h2>{tr("Sécurité")}</h2>
        <form className="stack" onSubmit={changePassword} noValidate>
          <h3>{hasPassword ? tr("Modifier mon mot de passe") : tr("Définir un mot de passe")}</h3>
          {!hasPassword && <span className="muted">Votre compte utilise Google. Vous pouvez aussi vous connecter avec un mot de passe.</span>}
          {hasPassword && <PasswordField id="cur" label={tr("Mot de passe actuel")} autoComplete="current-password" value={cur} onChange={setCur} error={pwErr.cur} />}
          <PasswordField id="pw" label={tr("Nouveau mot de passe")} autoComplete="new-password" value={pw} onChange={setPw} error={pwErr.pw} showRules />
          <PasswordField id="pw2" label={tr("Confirmation")} autoComplete="new-password" value={pw2} onChange={setPw2} error={pwErr.pw2} />
          {pwMsg && <div className={pwMsg.type} role={pwMsg.type === "error" ? "alert" : "status"}>{pwMsg.text}</div>}
          <button className="btn" disabled={pwBusy}>
            {pwBusy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Enregistrement…</> : tr("Enregistrer le mot de passe")}
          </button>
        </form>
        <h3>{tr("Verrouillage de l'application")}</h3>
        {lockOk ? (
          <>
            <Toggle id="applock" label={tr("Verrouiller avec l'empreinte")} hint={tr("À chaque ouverture, l'empreinte ou le code du téléphone est demandé. Valable sur cet appareil uniquement.")} checked={lockOn}
              onChange={async (v) => {
                setLockMsg(null);
                if (!v) { disableLock(); setLockOn(false); return; }
                try { await enableLock(user.id, user.email ?? ""); setLockOn(true); setLockMsg(tr("Verrouillage activé sur cet appareil.")); }
                catch { setLockOn(false); setLockMsg(tr("Activation annulée ou impossible. Vérifiez que l'empreinte ou un code est configuré sur le téléphone.")); }
              }} />
            {lockMsg && <span className="muted" role="status">{lockMsg}</span>}
          </>
        ) : (
          <span className="muted">{tr("Le verrouillage par empreinte n'est pas disponible sur cet appareil ou ce navigateur.")}</span>
        )}
        <h3>{tr("Appareils connectés")}</h3>
        <span className="muted">La liste détaillée des appareils n&apos;est pas disponible. Vous pouvez en revanche vous déconnecter ailleurs.</span>
        <button type="button" className="btn secondary" onClick={() => setConfirm("others")}>{tr("Déconnecter mes autres appareils")}</button>
        <button type="button" className="btn secondary" onClick={() => setConfirm("all")}>{tr("Me déconnecter de tous les appareils")}</button>
        <button type="button" className="btn secondary" onClick={() => setConfirm("here")}>{tr("Me déconnecter")}</button>
      </section>

      {confirm && (
        <ConfirmDialog
          title={confirm === "others" ? tr("Déconnecter les autres appareils ?") : confirm === "all" ? tr("Se déconnecter partout ?") : tr("Se déconnecter ?")}
          text={confirm === "others" ? "Cet appareil reste connecté. Tous les autres devront se reconnecter." : confirm === "all" ? "Tous vos appareils, y compris celui-ci, seront déconnectés." : tr("Vous devrez saisir à nouveau votre mot de passe pour revenir.")}
          confirmLabel={confirm === "others" ? tr("Déconnecter les autres") : tr("Me déconnecter")}
          busy={outBusy}
          onConfirm={() => signOut(confirm === "others" ? "others" : confirm === "all" ? "global" : "local")}
          onCancel={() => setConfirm(null)}
        />
      )}
    </main>
  );
}
