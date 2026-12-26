"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, MessageCircle } from "lucide-react";
import FormField from "@/components/FormField";
import { HANDOVER_MODES, confirmHandover, handoverLabel, proposeHandover } from "@/lib/requests";
import { dateFr } from "@/lib/format";

export type Agreement = { mode: string; place: string; when_text: string | null; proposed_by: string; proposed_at: string; confirmed_at: string | null } | null;

// Accord de remise : l'un propose (mode, lieu, moment), l'autre confirme. Rien n'est « convenu » avant la confirmation serveur.
export default function HandoverCard({ requestId, uid, agreement, editable, otherName, onChange }: {
  requestId: string; uid: string; agreement: Agreement; editable: boolean; otherName: string; onChange: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState(agreement?.mode ?? "");
  const [place, setPlace] = useState(agreement?.place ?? "");
  const [when, setWhen] = useState(agreement?.when_text ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});

  const confirmed = Boolean(agreement?.confirmed_at);
  const mine = agreement?.proposed_by === uid;

  async function run(fn: () => Promise<void>, after?: () => void) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      after?.();
      onChange();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Action impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!HANDOVER_MODES.some((m) => m.value === mode)) v.mode = "Choisissez un mode de remise.";
    if (place.trim().length < 3) v.place = "Indiquez le lieu (3 caractères minimum).";
    setFieldErr(v);
    if (Object.keys(v).length) return;
    run(() => proposeHandover(requestId, mode, place.trim(), when.trim()), () => setEditing(false));
  }

  return (
    <section className="card stack">
      <h2>Remise du colis</h2>
      {agreement && (
        <div className="stack" style={{ gap: 6 }}>
          <div className="row"><span className="muted">Mode</span><strong>{handoverLabel(agreement.mode)}</strong></div>
          <div className="row"><span className="muted">Lieu</span><span>{agreement.place}</span></div>
          {agreement.when_text && <div className="row"><span className="muted">Quand</span><span>{agreement.when_text}</span></div>}
          <div className="row">
            <span className="muted">Statut</span>
            <strong>{confirmed ? `Convenu ✓ (${dateFr(agreement.confirmed_at!)})` : mine ? `En attente de confirmation de ${otherName}` : `Proposé par ${otherName} : à confirmer`}</strong>
          </div>
        </div>
      )}
      {!agreement && <span className="muted">Rien n&apos;est encore convenu. Discutez avec {otherName}, puis l&apos;un de vous propose un mode, un lieu et un moment ; l&apos;autre confirme.</span>}
      {editable && agreement && !confirmed && !mine && !editing && (
        <button className="btn" disabled={busy} onClick={() => run(() => confirmHandover(requestId))}>
          {busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : "Confirmer cette remise"}
        </button>
      )}
      {editable && !editing && (
        <button className="btn secondary" onClick={() => { setEditing(true); setErr(null); }}>{agreement ? "Proposer autre chose" : "Proposer une remise"}</button>
      )}
      {editable && editing && (
        <form className="stack" onSubmit={submit} noValidate>
          <div className="stack" role="radiogroup" aria-label="Mode de remise" style={{ gap: 8 }}>
            {HANDOVER_MODES.map((m) => (
              <label key={m.value} className="handover-opt" data-on={mode === m.value}>
                <input type="radio" name="handover" checked={mode === m.value} onChange={() => setMode(m.value)} />
                <span><strong>{m.label}</strong><span className="muted">{m.hint}</span></span>
              </label>
            ))}
            {fieldErr.mode && <span className="ff-err" role="alert">{fieldErr.mode}</span>}
          </div>
          <FormField id="h-place" label="Lieu précis" value={place} onChange={(e) => setPlace(e.target.value)} error={fieldErr.place} />
          <FormField id="h-when" label="Date et heure (facultatif)" placeholder="Ex. samedi 15 h" value={when} onChange={(e) => setWhen(e.target.value)} />
          <button className="btn" disabled={busy}>{busy ? <Loader2 size={20} className="spin" aria-hidden="true" /> : "Envoyer la proposition"}</button>
          <button type="button" className="btn secondary" onClick={() => setEditing(false)}>Annuler</button>
        </form>
      )}
      {err && <div className="error" role="alert">{err}</div>}
      <Link href={`/messages/${requestId}`} className="btn secondary"><MessageCircle size={18} aria-hidden="true" />&nbsp;Discuter avec {otherName}</Link>
    </section>
  );
}
