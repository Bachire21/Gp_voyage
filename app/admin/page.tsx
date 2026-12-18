"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Check = { id: string; user_id: string; id_doc_path: string; selfie_path: string; ticket_path: string; created_at: string; profiles: { full_name: string } | null };
type Report = { id: string; reason: string; request_id: string | null; created_at: string; status: string };

export default function Admin() {
  const router = useRouter();
  const [checks, setChecks] = useState<Check[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const load = useCallback(async () => {
    const sb = supabase();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) {
      router.push("/connexion");
      return;
    }
    const { data: p } = await sb.from("profiles").select("role").eq("id", u.user.id).single();
    if (p?.role !== "admin") {
      setError("Accès réservé aux administrateurs.");
      return;
    }
    setOk(true);
    const { data: c } = await sb
      .from("identity_checks")
      .select("id, user_id, id_doc_path, selfie_path, ticket_path, created_at, profiles(full_name)")
      .eq("status", "pending")
      .order("created_at");
    setChecks((c as unknown as Check[]) ?? []);
    const { data: r } = await sb.from("reports").select("id, reason, request_id, created_at, status").eq("status", "open").order("created_at");
    setReports((r as Report[]) ?? []);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function openDoc(path: string) {
    const { data, error } = await supabase().storage.from("identity").createSignedUrl(path, 120);
    if (error || !data) setError(error?.message ?? "Document introuvable");
    else window.open(data.signedUrl, "_blank", "noopener");
  }

  async function decide(id: string, approve: boolean) {
    const { error } = await supabase().rpc("approve_identity", { p_check: id, p_approve: approve });
    if (error) setError(error.message);
    else load();
  }

  async function closeReport(id: string) {
    const { error } = await supabase().from("reports").update({ status: "closed" }).eq("id", id);
    if (error) setError(error.message);
    else load();
  }

  if (!ok) return <main>{error ? <div className="error">{error}</div> : "Chargement…"}</main>;

  return (
    <main className="stack">
      <h1>Administration</h1>
      {error && <div className="error">{error}</div>}

      <h2>Vérifications d'identité ({checks.length})</h2>
      {checks.length === 0 && <div className="notice">Aucun dossier en attente.</div>}
      {checks.map((c) => (
        <div key={c.id} className="card stack">
          <strong>{c.profiles?.full_name ?? c.user_id}</strong>
          <span className="muted">Envoyé le {new Date(c.created_at).toLocaleString("fr-FR")}</span>
          <div className="row">
            <button className="btn secondary" onClick={() => openDoc(c.id_doc_path)}>Pièce</button>
            <button className="btn secondary" onClick={() => openDoc(c.selfie_path)}>Selfie</button>
            <button className="btn secondary" onClick={() => openDoc(c.ticket_path)}>Billet</button>
          </div>
          <div className="row">
            <button className="btn" onClick={() => decide(c.id, true)}>Valider</button>
            <button className="btn danger" onClick={() => decide(c.id, false)}>Refuser</button>
          </div>
        </div>
      ))}

      <h2>Signalements ({reports.length})</h2>
      {reports.length === 0 && <div className="notice">Aucun signalement ouvert.</div>}
      {reports.map((r) => (
        <div key={r.id} className="card stack">
          <span>{r.reason}</span>
          <span className="muted">Demande : {r.request_id ?? "aucune"} · {new Date(r.created_at).toLocaleString("fr-FR")}</span>
          <button className="btn secondary" onClick={() => closeReport(r.id)}>Marquer comme traité</button>
        </div>
      ))}
    </main>
  );
}
