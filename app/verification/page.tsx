"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Verification() {
  const router = useRouter();
  const [idDoc, setIdDoc] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [ticket, setTicket] = useState<File | null>(null);
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!idDoc || !selfie || !ticket) return;
    setBusy(true);
    setMsg(null);
    const sb = supabase();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) {
      router.push("/connexion");
      return;
    }
    const uid = u.user.id;
    const stamp = Date.now();
    const paths = {
      id: `${uid}/${stamp}-identite-${idDoc.name}`,
      selfie: `${uid}/${stamp}-selfie-${selfie.name}`,
      ticket: `${uid}/${stamp}-billet-${ticket.name}`,
    };
    const ups = await Promise.all([
      sb.storage.from("identity").upload(paths.id, idDoc),
      sb.storage.from("identity").upload(paths.selfie, selfie),
      sb.storage.from("identity").upload(paths.ticket, ticket),
    ]);
    const failed = ups.find((r) => r.error);
    if (failed?.error) {
      setBusy(false);
      setMsg({ type: "error", text: `Envoi impossible : ${failed.error.message}` });
      return;
    }
    const { error } = await sb.from("identity_checks").insert({
      user_id: uid,
      id_doc_path: paths.id,
      selfie_path: paths.selfie,
      ticket_path: paths.ticket,
    });
    if (!error && phone) {
      await sb.from("profile_private").upsert({ user_id: uid, phone });
    }
    setBusy(false);
    if (error) setMsg({ type: "error", text: error.message });
    else setMsg({ type: "ok", text: "Dossier envoyé. Vous serez prévenu après le contrôle." });
  }

  return (
    <main className="stack">
      <h1>Vérifier mon identité</h1>
      <p className="muted">Obligatoire avant de publier un trajet. Les expéditeurs voient seulement le badge « Identité vérifiée », jamais vos documents.</p>
      <form className="card stack" onSubmit={submit}>
        <label className="field">
          Pièce d'identité (photo lisible)
          <input type="file" accept="image/*,application/pdf" onChange={(e) => setIdDoc(e.target.files?.[0] ?? null)} required />
        </label>
        <label className="field">
          Selfie (visage dégagé, bonne lumière)
          <input type="file" accept="image/*" capture="user" onChange={(e) => setSelfie(e.target.files?.[0] ?? null)} required />
        </label>
        <label className="field">
          Billet d'avion ou réservation
          <input type="file" accept="image/*,application/pdf" onChange={(e) => setTicket(e.target.files?.[0] ?? null)} required />
        </label>
        <label className="field">
          Téléphone (WhatsApp de préférence)
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        {msg && <div className={msg.type}>{msg.text}</div>}
        <button className="btn" disabled={busy}>Envoyer pour vérification</button>
      </form>
      <div className="notice">Vos documents sont stockés dans un espace privé, vus uniquement par l'équipe de vérification.</div>
    </main>
  );
}
