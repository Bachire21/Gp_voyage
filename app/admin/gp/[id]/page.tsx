"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import Avatar from "@/components/Avatar";
import ConfirmDialog from "@/components/ConfirmDialog";
import { ACTION_LABEL, GP_KIND_LABEL, GP_STATUS_LABEL, GpDetail, openPrivateDoc, rpcAdmin } from "@/lib/admin";

type Decision = "approve" | "reject" | "request_info";

export default function GpDossier() {
  const { id } = useParams<{ id: string }>();
  const [d, setD] = useState<GpDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<Decision | null>(null);
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState<Decision | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setD(await rpcAdmin<GpDetail>("admin_gp_detail", { p_user: id }));
      setLoadError(null);
    } catch (e) {
      setLoadError((e as Error).message || "Dossier introuvable.");
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  async function run(action: Decision | "start") {
    setBusy(true);
    setError(null);
    try {
      if (action === "start") await rpcAdmin("admin_gp_start_review", { p_user: id });
      else await rpcAdmin("admin_gp_decide", { p_user: id, p_decision: action, p_message: message.trim() || null });
      // Le succès n'est annoncé qu'après la réponse du serveur ; on recharge l'état réel.
      await load();
      setDone(action === "start" ? "Examen commencé." : action === "approve" ? "Compte GP validé. Le candidat est prévenu." : action === "reject" ? "Dossier refusé. Le candidat est prévenu." : "Demande envoyée. Le candidat est prévenu.");
      setMode(null);
      setMessage("");
    } catch (e) {
      setDone(null);
      setError((e as Error).message || "L'action a échoué. Rien n'a été modifié.");
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  async function doc(path: string) {
    setError(null);
    try {
      await openPrivateDoc(path);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (loadError) return (
    <div className="stack">
      <Link href="/admin/gp" className="back"><ArrowLeft size={18} aria-hidden="true" /> Retour aux dossiers</Link>
      <div className="error" role="alert">{loadError}</div>
    </div>
  );
  if (!d) return <span className="muted">Chargement…</span>;

  const final = d.status === "approved" || d.status === "rejected";
  const needMsg = mode === "reject" || mode === "request_info";
  const msgOk = !needMsg || message.trim().length >= 5;
  const docs = d.documents;

  return (
    <div className="stack">
      <Link href="/admin/gp" className="back"><ArrowLeft size={18} aria-hidden="true" /> Retour aux dossiers</Link>
      <div className="card app-row">
        <Avatar path={d.avatar_path} external={d.avatar_url} size={64} name={d.full_name} />
        <span className="grow">
          <h1 style={{ margin: 0 }}>{d.full_name}</h1>
          <span className="badge-soft">{GP_STATUS_LABEL[d.status]}</span>
        </span>
      </div>

      {done && <div className="ok" role="status">{done}</div>}
      {error && <div className="error" role="alert">{error}</div>}

      <div className="card stack">
        <h2>Informations</h2>
        <dl className="dl">
          <dt>Prénom</dt><dd>{d.first_name ?? "—"}</dd>
          <dt>Nom</dt><dd>{d.last_name ?? "—"}</dd>
          <dt>E-mail</dt><dd>{d.email ?? "—"}</dd>
          <dt>Téléphone</dt><dd>{d.phone ?? "Non renseigné"}</dd>
          <dt>Pays</dt><dd>{d.country ?? "—"}</dd>
          <dt>Ville</dt><dd>{d.city ?? "—"}</dd>
          <dt>Type de GP</dt><dd>{GP_KIND_LABEL[d.kind] ?? d.kind}</dd>
          {d.business_name && (<><dt>Activité</dt><dd>{d.business_name}</dd></>)}
          {d.kind === "company_member" && (<><dt>Entreprise</dt><dd>{d.company_name ?? "—"}</dd><dt>E-mail du responsable</dt><dd>{d.manager_email ?? "—"}</dd></>)}
          <dt>Dossier déposé le</dt><dd>{new Date(d.submitted_at).toLocaleString("fr-FR")}</dd>
        </dl>
        <h3>Présentation</h3>
        <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{d.bio_pro}</p>
      </div>

      <div className="card stack">
        <h2>Documents (privés)</h2>
        {!docs && <div className="notice">Aucun document transmis.</div>}
        {docs && (
          <div className="docs">
            {docs.id_doc_path ? <button className="btn secondary" onClick={() => doc(docs.id_doc_path!)}><FileText size={18} aria-hidden="true" /> Pièce d&apos;identité</button> : <span className="muted">Pièce d&apos;identité : non transmise</span>}
            {docs.selfie_path ? <button className="btn secondary" onClick={() => doc(docs.selfie_path!)}><FileText size={18} aria-hidden="true" /> Selfie</button> : <span className="muted">Selfie : non transmis</span>}
            {docs.ticket_path ? <button className="btn secondary" onClick={() => doc(docs.ticket_path!)}><FileText size={18} aria-hidden="true" /> Billet d&apos;avion</button> : <span className="muted">Billet d&apos;avion : non transmis</span>}
          </div>
        )}
        <span className="muted">Les liens s&apos;ouvrent pour 2 minutes seulement.</span>
      </div>

      {d.admin_message && (
        <div className="notice"><strong>Dernier message au candidat :</strong> {d.admin_message}{d.decided_by_name ? ` (${d.decided_by_name})` : ""}</div>
      )}

      <div className="card stack">
        <h2>Décision</h2>
        {final && <div className="notice">Ce dossier a reçu une décision finale ({GP_STATUS_LABEL[d.status].toLowerCase()}). Il ne peut plus être modifié.</div>}
        {!final && !mode && (
          <>
            {d.status === "pending" && <button className="btn secondary" disabled={busy} onClick={() => run("start")}>Commencer la vérification</button>}
            {d.status === "needs_info" && <div className="notice">En attente d&apos;informations du candidat : validation impossible tant qu&apos;il n&apos;a pas renvoyé son dossier.</div>}
            {d.status !== "needs_info" && <button className="btn" onClick={() => setConfirm("approve")}>Valider le compte GP</button>}
            <button className="btn secondary" onClick={() => setMode("request_info")}>Demander des informations complémentaires</button>
            <button className="btn danger" onClick={() => setMode("reject")}>Refuser</button>
          </>
        )}
        {!final && needMsg && (
          <>
            <label className="field">
              {mode === "reject" ? "Motif du refus (obligatoire, visible par le candidat)" : "Informations demandées (obligatoire, visible par le candidat)"}
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} />
            </label>
            <button className={mode === "reject" ? "btn danger" : "btn"} disabled={!msgOk || busy} onClick={() => setConfirm(mode)}>
              {mode === "reject" ? "Refuser le dossier" : "Envoyer la demande"}
            </button>
            <button className="btn secondary" onClick={() => { setMode(null); setMessage(""); setError(null); }}>Annuler</button>
          </>
        )}
      </div>

      <div className="card stack">
        <h2>Historique des décisions</h2>
        {d.history.length === 0 && <span className="muted">Aucun événement.</span>}
        <ul className="plain">
          {d.history.map((h, i) => (
            <li key={i}>
              <strong>{ACTION_LABEL[h.action] ?? h.action}</strong>
              <span className="muted"> · {new Date(h.at).toLocaleString("fr-FR")}{h.admin ? ` · ${h.admin}` : ""}</span>
              {h.message && <div>{h.message}</div>}
            </li>
          ))}
        </ul>
      </div>

      {confirm && (
        <ConfirmDialog
          title={confirm === "approve" ? "Valider ce compte GP ?" : confirm === "reject" ? "Refuser ce dossier ?" : "Envoyer la demande ?"}
          text={confirm === "approve" ? `${d.full_name} pourra publier des trajets. Votre nom et la date seront enregistrés.${docs?.id_doc_path && docs?.selfie_path ? "" : " Attention : la pièce d'identité ou le selfie n'a pas été transmis."}` : confirm === "reject" ? "La décision est définitive et le motif sera communiqué au candidat." : "Le candidat verra votre message et pourra renvoyer son dossier."}
          confirmLabel={confirm === "approve" ? "Valider" : confirm === "reject" ? "Refuser" : "Envoyer"}
          danger={confirm === "reject"}
          busy={busy}
          onConfirm={() => run(confirm)}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
