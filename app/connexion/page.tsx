"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function Connexion() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [user, setUser] = useState<string | null>(null);
  const [verification, setVerification] = useState<string>("none");
  const [isAdmin, setIsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const { data } = await supabase().auth.getUser();
    if (data.user) {
      setUser(data.user.email ?? "");
      const { data: p } = await supabase().from("profiles").select("verification, role").eq("id", data.user.id).single();
      if (p) {
        setVerification(p.verification);
        setIsAdmin(p.role === "admin");
      }
    } else {
      setUser(null);
    }
  }

  useEffect(() => {
    refresh();
    // Le lien « Créer un compte » de la fenêtre de connexion ouvre directement l'inscription.
    const applyHash = () => {
      if (window.location.hash === "#inscription") setMode("signup");
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const auth = supabase().auth;
    const res =
      mode === "login"
        ? await auth.signInWithPassword({ email, password })
        : await auth.signUp({ email, password, options: { data: { full_name: name } } });
    setBusy(false);
    if (res.error) {
      setMsg({ type: "error", text: res.error.message });
      return;
    }
    if (mode === "signup" && !res.data.session) {
      setMsg({ type: "ok", text: "Compte créé. Vérifiez votre e-mail pour confirmer, puis connectez-vous." });
      return;
    }
    await refresh();
  }

  async function logout() {
    await supabase().auth.signOut();
    setUser(null);
  }

  if (user) {
    return (
      <main className="stack">
        <h1>Mon compte</h1>
        <div className="card stack">
          <span className="muted">{user}</span>
          <span className={verification === "approved" ? "badge" : "notice"}>
            {verification === "approved" && "Identité vérifiée"}
            {verification === "pending" && "Vérification en cours"}
            {verification === "rejected" && "Vérification refusée, merci de renvoyer vos documents"}
            {verification === "none" && "Identité non vérifiée"}
          </span>
          {verification !== "approved" && verification !== "pending" && (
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
      <h1>{mode === "login" ? "Connexion" : "Créer un compte"}</h1>
      <form className="card stack" onSubmit={submit}>
        {mode === "signup" && (
          <label className="field">
            Nom affiché
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        <label className="field">
          E-mail
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field">
          Mot de passe (8 caractères minimum)
          <input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {msg && <div className={msg.type}>{msg.text}</div>}
        <button className="btn" disabled={busy}>{mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
      </form>
      <button className="btn secondary" onClick={() => setMode(mode === "login" ? "signup" : "login")}>
        {mode === "login" ? "Pas encore de compte ? S'inscrire" : "J'ai déjà un compte"}
      </button>
    </main>
  );
}
