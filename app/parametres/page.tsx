"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useMyProfile, MyPrivate } from "@/lib/useMyProfile";
import { passwordOk } from "@/lib/validation";
import PasswordField from "@/components/PasswordField";
import Toggle from "@/components/Toggle";
import ConfirmDialog from "@/components/ConfirmDialog";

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

  useEffect(() => {
    // Atteindre directement une section (#securite, #notifications…) une fois la page chargée.
    if (!loading && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [loading]);

  if (loading) return <main className="muted">Chargement…</main>;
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
      <Link href="/profil" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <h1>Paramètres</h1>
      {toast && <div className={toast.type} role={toast.type === "error" ? "alert" : "status"}>{toast.text}</div>}

      <section className="card stack" id="compte">
        <h2>Compte</h2>
        <div className="kv"><span className="muted">Adresse e-mail</span><span>{user.email}</span></div>
        <div className="kv"><span className="muted">Téléphone</span><span>{p.phone ?? "Non renseigné"}</span></div>
        <Link href="/profil/modifier" className="btn secondary">Modifier mes informations</Link>
        <span className="muted">La modification de l&apos;adresse e-mail sera disponible prochainement.</span>
      </section>

      <section className="card stack" id="notifications">
        <h2>Notifications</h2>
        <Toggle id="n1" label="Activer les notifications" checked={p.notif_enabled} disabled={disabledAll} onChange={(v) => setFlag("notif_enabled", v)} />
        <Toggle id="n2" label="Colis" hint="Demandes reçues, colis livrés, demandes refusées." checked={p.notif_parcels} disabled={disabledAll || !p.notif_enabled} onChange={(v) => setFlag("notif_parcels", v)} />
        <Toggle id="n3" label="Réservations" hint="Demandes acceptées par un voyageur." checked={p.notif_bookings} disabled={disabledAll || !p.notif_enabled} onChange={(v) => setFlag("notif_bookings", v)} />
        <span className="muted">Elles s&apos;affichent dans la cloche de l&apos;application. Les e-mails et notifications sur le téléphone ne sont pas encore disponibles.</span>
      </section>

      <section className="card stack" id="confidentialite">
        <h2>Confidentialité</h2>
        <Toggle id="c1" label="Afficher ma ville et mon pays" hint="Visible sur mon profil public." checked={p.show_location} disabled={disabledAll} onChange={(v) => setFlag("show_location", v)} />
        <Toggle id="c2" label="Afficher ma date d'inscription" hint="Visible sur mon profil public." checked={p.show_member_since} disabled={disabledAll} onChange={(v) => setFlag("show_member_since", v)} />
        <span className="muted">Votre nom, votre photo et votre présentation sont publics. Votre e-mail et votre téléphone ne le sont jamais.</span>
        <Link href={`/profil/${profile.id}`} className="inline-link">Voir mon profil public</Link>
      </section>

      <section className="card stack" id="securite">
        <h2>Sécurité</h2>
        <form className="stack" onSubmit={changePassword} noValidate>
          <h3>{hasPassword ? "Modifier mon mot de passe" : "Définir un mot de passe"}</h3>
          {!hasPassword && <span className="muted">Votre compte utilise Google. Vous pouvez aussi vous connecter avec un mot de passe.</span>}
          {hasPassword && <PasswordField id="cur" label="Mot de passe actuel" autoComplete="current-password" value={cur} onChange={setCur} error={pwErr.cur} />}
          <PasswordField id="pw" label="Nouveau mot de passe" autoComplete="new-password" value={pw} onChange={setPw} error={pwErr.pw} showRules />
          <PasswordField id="pw2" label="Confirmation" autoComplete="new-password" value={pw2} onChange={setPw2} error={pwErr.pw2} />
          {pwMsg && <div className={pwMsg.type} role={pwMsg.type === "error" ? "alert" : "status"}>{pwMsg.text}</div>}
          <button className="btn" disabled={pwBusy}>
            {pwBusy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Enregistrement…</> : "Enregistrer le mot de passe"}
          </button>
        </form>
        <h3>Appareils connectés</h3>
        <span className="muted">La liste détaillée des appareils n&apos;est pas disponible. Vous pouvez en revanche vous déconnecter ailleurs.</span>
        <button type="button" className="btn secondary" onClick={() => setConfirm("others")}>Déconnecter mes autres appareils</button>
        <button type="button" className="btn secondary" onClick={() => setConfirm("all")}>Me déconnecter de tous les appareils</button>
        <button type="button" className="btn secondary" onClick={() => setConfirm("here")}>Me déconnecter</button>
      </section>

      {confirm && (
        <ConfirmDialog
          title={confirm === "others" ? "Déconnecter les autres appareils ?" : confirm === "all" ? "Se déconnecter partout ?" : "Se déconnecter ?"}
          text={confirm === "others" ? "Cet appareil reste connecté. Tous les autres devront se reconnecter." : confirm === "all" ? "Tous vos appareils, y compris celui-ci, seront déconnectés." : "Vous devrez saisir à nouveau votre mot de passe pour revenir."}
          confirmLabel={confirm === "others" ? "Déconnecter les autres" : "Me déconnecter"}
          busy={outBusy}
          onConfirm={() => signOut(confirm === "others" ? "others" : confirm === "all" ? "global" : "local")}
          onCancel={() => setConfirm(null)}
        />
      )}
    </main>
  );
}
