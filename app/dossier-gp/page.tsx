"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useMyProfile } from "@/lib/useMyProfile";
import { GP_STATUS_LABEL, GpStatus } from "@/lib/admin";

type Dossier = { kind: string; business_name: string | null; company_name: string | null; manager_email: string | null; bio_pro: string; status: GpStatus; admin_message: string | null };

function ext(f: File): string {
  const e = (f.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return e && e.length <= 5 ? e : f.type === "application/pdf" ? "pdf" : "jpg";
}

// Dossier du candidat GP : dépôt, suivi du statut, réponse aux demandes d'informations.
export default function DossierGp() {
  const { profile } = useMyProfile();
  const [d, setD] = useState<Dossier | null | undefined>(undefined);
  const [kind, setKind] = useState("independent");
  const [business, setBusiness] = useState("");
  const [company, setCompany] = useState("");
  const [manager, setManager] = useState("");
  const [bio, setBio] = useState("");
  const [idDoc, setIdDoc] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [ticket, setTicket] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function load(uid: string) {
    const { data, error } = await supabase().from("gp_profiles").select("kind, business_name, company_name, manager_email, bio_pro, status, admin_message").eq("user_id", uid).maybeSingle();
    if (error) { setError("Impossible de charger votre dossier."); setD(null); return; }
    const row = data as Dossier | null;
    setD(row);
    if (row) { setKind(row.kind); setBusiness(row.business_name ?? ""); setCompany(row.company_name ?? ""); setManager(row.manager_email ?? ""); setBio(row.bio_pro); }
  }
  useEffect(() => {
    if (profile?.id) load(profile.id);
  }, [profile?.id]);

  if (!profile || d === undefined) return <main><span className="muted">Chargement…</span></main>;
  if (profile.account_type !== "gp") return (
    <main className="stack">
      <h1>Dossier GP</h1>
      <div className="notice">Cet espace est réservé aux comptes Travailleur GP.</div>
    </main>
  );

  const first = d === null;
  const editable = first || d.status === "needs_info";
  const company_ = kind === "company_member";
  const bioOk = bio.trim().length >= 20 && bio.trim().length <= 1000;
  const companyOk = !company_ || (company.trim().length > 1 && /^\S+@\S+\.\S+$/.test(manager.trim()));
  const docsOk = !first || (!!idDoc && !!selfie);
  const canSend = bioOk && companyOk && docsOk && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSend) return;
    setBusy(true);
    setError(null);
    const sb = supabase();
    const uid = profile!.id;
    const stamp = Date.now();
    try {
      const up = async (f: File | null, label: string) => {
        if (!f) return null;
        const path = `${uid}/${stamp}-${label}.${ext(f)}`;
        const { error } = await sb.storage.from("identity").upload(path, f, { upsert: false });
        if (error) throw new Error(`Envoi du document impossible : ${error.message}`);
        return path;
      };
      const [pId, pSelfie, pTicket] = [await up(idDoc, "identite"), await up(selfie, "selfie"), await up(ticket, "billet")];
      const { error } = await sb.rpc("gp_submit", {
        p_kind: kind, p_business: business.trim() || null, p_company: company_ ? company.trim() : null,
        p_manager_email: company_ ? manager.trim() : null, p_bio: bio.trim(),
        p_id_path: pId, p_selfie_path: pSelfie, p_ticket_path: pTicket,
      });
      if (error) throw new Error(error.message);
      await load(uid);
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="stack">
      <h1>Mon dossier GP</h1>
      {d && <div className="notice"><strong>{GP_STATUS_LABEL[d.status]}</strong>{(d.status === "pending" || d.status === "in_review") && " — votre dossier est en cours d'examen. Vous serez prévenu de la décision."}</div>}
      {sent && <div className="ok" role="status">Dossier envoyé. Il sera examiné par l&apos;équipe GP VOYAGE.</div>}
      {d?.status === "needs_info" && d.admin_message && <div className="error"><strong>Informations demandées :</strong> {d.admin_message}</div>}
      {d?.status === "rejected" && <div className="error"><strong>Dossier refusé.</strong>{d.admin_message ? ` Motif : ${d.admin_message}` : ""}</div>}
      {d?.status === "approved" && (
        <>
          <div className="ok">Votre compte GP est validé.</div>
          <Link href="/publier" className="btn">Publier un trajet</Link>
        </>
      )}

      {editable ? (
        <form className="card stack" onSubmit={submit}>
          <label className="field">Je suis
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="independent">GP indépendant</option>
              <option value="company_member">Membre d&apos;une entreprise</option>
            </select>
          </label>
          <label className="field">Nom commercial (facultatif)
            <input value={business} onChange={(e) => setBusiness(e.target.value)} maxLength={80} />
          </label>
          {company_ && (
            <>
              <label className="field">Nom de l&apos;entreprise
                <input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={80} required />
              </label>
              <label className="field">E-mail du responsable de l&apos;entreprise
                <input type="email" value={manager} onChange={(e) => setManager(e.target.value)} required />
              </label>
              <span className="muted">L&apos;entreprise sera vérifiée par l&apos;administration ; rien n&apos;est créé automatiquement.</span>
            </>
          )}
          <label className="field">Présentation professionnelle (20 à 1000 caractères)
            <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={1000} required />
          </label>
          <label className="field">Pièce d&apos;identité {first ? "(obligatoire)" : "(à renvoyer si demandé)"}
            <input type="file" accept="image/*,application/pdf" onChange={(e) => setIdDoc(e.target.files?.[0] ?? null)} />
          </label>
          <label className="field">Selfie {first ? "(obligatoire)" : "(à renvoyer si demandé)"}
            <input type="file" accept="image/*" capture="user" onChange={(e) => setSelfie(e.target.files?.[0] ?? null)} />
          </label>
          <label className="field">Billet d&apos;avion (facultatif)
            <input type="file" accept="image/*,application/pdf" onChange={(e) => setTicket(e.target.files?.[0] ?? null)} />
          </label>
          <span className="muted">Vos documents restent privés : seuls les administrateurs peuvent les consulter.</span>
          {error && <div className="error" role="alert">{error}</div>}
          <button className="btn" disabled={!canSend}>{busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : first ? "Envoyer mon dossier" : "Renvoyer mon dossier"}</button>
        </form>
      ) : (
        error && <div className="error" role="alert">{error}</div>
      )}
    </main>
  );
}
