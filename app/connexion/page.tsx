"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { avatarUrl, removeAvatar, saveAvatar } from "@/lib/avatar";
import { emailOk } from "@/lib/validation";
import FormField from "@/components/FormField";
import PasswordField from "@/components/PasswordField";
import AvatarPicker from "@/components/AvatarPicker";
import GoogleButton from "@/components/GoogleButton";

export default function Connexion() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errs, setErrs] = useState<{ email?: string; password?: string }>({});
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [user, setUser] = useState<string | null>(null);
  const [verification, setVerification] = useState<string>("none");
  const [accountType, setAccountType] = useState<string>("client");
  const [isAdmin, setIsAdmin] = useState(false);
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [avatarExt, setAvatarExt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);

  async function refresh() {
    const { data } = await supabase().auth.getUser();
    if (data.user) {
      setUid(data.user.id);
      setUser(data.user.email ?? "");
      const { data: p } = await supabase()
        .from("profiles")
        .select("verification, role, account_type, avatar_path, avatar_url")
        .eq("id", data.user.id)
        .single();
      if (p) {
        setVerification(p.verification);
        setIsAdmin(p.role === "admin");
        setAccountType(p.account_type ?? "client");
        setAvatarPath(p.avatar_path ?? null);
        setAvatarExt(p.avatar_url ?? null);
      }
      return p;
    }
    setUser(null);
    setUid(null);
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
    // Redirection selon le rôle. Les espaces Client et GP n'existent pas encore : accueil en attendant.
    router.push(p?.role === "admin" ? "/admin" : "/");
  }

  async function logout() {
    await supabase().auth.signOut();
    setUser(null);
    setUid(null);
  }

  async function changePhoto(blob: Blob | null) {
    if (!uid) return;
    setPhotoBusy(true);
    setPhotoMsg(null);
    try {
      if (blob) {
        setAvatarPath(await saveAvatar(supabase(), uid, blob, avatarPath));
        setAvatarExt(null);
      } else if (avatarPath || avatarExt) {
        await removeAvatar(supabase(), uid, avatarPath);
        setAvatarPath(null);
        setAvatarExt(null);
      }
    } catch {
      setPhotoMsg("La photo n'a pas pu être enregistrée. Réessayez.");
    }
    setPhotoBusy(false);
  }

  if (user) {
    return (
      <main className="stack">
        <h1>Mon compte</h1>
        <div className="card stack">
          <AvatarPicker value={null} onChange={changePhoto} existingUrl={avatarUrl(supabase(), avatarPath, avatarExt)} busy={photoBusy} />
          {photoMsg && <div className="error" role="alert">{photoMsg}</div>}
          <span className="muted">{user}</span>
          {accountType === "client" && !isAdmin && <span className="badge">Compte Client</span>}
          {accountType === "gp" && (
            <span className={verification === "approved" ? "badge" : "notice"}>
              {verification === "approved" && "GP vérifié"}
              {verification === "pending" && "Vérification en cours"}
              {verification === "rejected" && "Vérification refusée, merci de renvoyer vos documents"}
              {verification === "none" && "Identité non vérifiée"}
            </span>
          )}
          {accountType === "gp" && verification !== "approved" && verification !== "pending" && (
            <Link href="/verification" className="btn">Vérifier mon identité</Link>
          )}
        </div>
        {isAdmin && <Link href="/admin" className="btn secondary">Espace administration</Link>}
        <button className="btn secondary" onClick={logout}>Se déconnecter</button>
      </main>
    );
  }

  return (
    <main className="stack">
      <h1>Connexion</h1>
      <GoogleButton />
      <div className="or" role="separator"><span>ou avec votre e-mail</span></div>
      <form className="card stack" onSubmit={submit} noValidate>
        <FormField id="email" label="Adresse e-mail" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
        <PasswordField id="password" label="Mot de passe" autoComplete="current-password" value={password} onChange={setPassword} error={errs.password} />
        {msg && <div className={msg.type} role="alert">{msg.text}</div>}
        <button className="btn" disabled={busy}>
          {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Connexion…</> : "Se connecter"}
        </button>
      </form>
      <Link href="/inscription" className="btn secondary">Pas encore de compte ? Créer un compte</Link>
    </main>
  );
}
