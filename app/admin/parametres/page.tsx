"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, FileText, Loader2 } from "lucide-react";
import { PageHead, Pill, State, Table } from "@/components/admin/ui";
import { PrefsPicker } from "@/components/Prefs";
import Toggle from "@/components/Toggle";
import { rpcAdmin } from "@/lib/admin";
import { fetchPublicSettings } from "@/lib/events";
import { supabase } from "@/lib/supabase";

type Msg = { type: "ok" | "error"; text: string } | null;
type Log = { id: string; action: string; details: Record<string, unknown> | null; created_at: string; actor: { full_name: string } | null };
const ACTION: Record<string, string> = {
  setting_docs_required: "Documents d'identité GP : réglage modifié", settings_saved: "Coordonnées et message d'information modifiés",
  event_saved: "Événement enregistré", event_deleted: "Événement supprimé", report_resolved: "Réclamation clôturée avec réponse",
  gp_approve: "Compte GP validé", gp_reject: "Compte GP refusé", trip_cancelled: "Annonce retirée",
};

// Paramètres de la plateforme : chaque réglage passe par une fonction réservée aux administrateurs ; rien n'est affiché comme enregistré avant la réponse du serveur.
export default function Parametres() {
  const [docs, setDocs] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [c, setC] = useState({ email: "", phone: "", whatsapp: "", notice: "" });
  const [cBusy, setCBusy] = useState(false);
  const [cMsg, setCMsg] = useState<Msg>(null);
  const [logs, setLogs] = useState<Log[] | null>(null);

  const loadLogs = useCallback(async () => {
    const { data, error } = await supabase().from("admin_audit_log").select("id, action, details, created_at, actor:profiles!actor_id(full_name)").order("created_at", { ascending: false }).limit(15);
    setLogs(error || !Array.isArray(data) ? [] : (data as unknown as Log[]));
  }, []);

  useEffect(() => {
    rpcAdmin<{ gp_docs_required: boolean }>("admin_settings_get").then((s) => setDocs(!!s.gp_docs_required)).catch(() => setFailed(true));
    fetchPublicSettings().then((s) => setC({ email: s.support_email ?? "", phone: s.support_phone ?? "", whatsapp: s.support_whatsapp ?? "", notice: s.notice_message ?? "" }));
    loadLogs();
  }, [loadLogs]);

  async function change(v: boolean) {
    setBusy(true); setMsg(null);
    try {
      await rpcAdmin("admin_set_gp_docs_required", { p_value: v });
      setDocs(v);
      setMsg({ type: "ok", text: v ? "Les documents d'identité sont maintenant obligatoires pour les nouveaux GP." : "Les documents d'identité sont maintenant facultatifs (phase de test)." });
      loadLogs();
    } catch (e) { setMsg({ type: "error", text: (e as Error).message }); } finally { setBusy(false); }
  }
  async function saveContact(e: React.FormEvent) {
    e.preventDefault();
    setCBusy(true); setCMsg(null);
    try {
      await rpcAdmin("admin_settings_save", { p_email: c.email, p_phone: c.phone, p_whatsapp: c.whatsapp, p_notice: c.notice });
      setCMsg({ type: "ok", text: "Enregistré. Les coordonnées apparaissent dans Aide et Conditions ; le message s'affiche en haut de l'application." });
      loadLogs();
    } catch (err) { setCMsg({ type: "error", text: (err as Error).message }); } finally { setCBusy(false); }
  }

  return (
    <div className="stack">
      <PageHead title="Paramètres" sub="Règles de la plateforme, coordonnées d'assistance, messages et journal des actions" />
      {failed && <div className="error" role="alert">Impossible de charger les paramètres. Vérifiez que les scripts 009, 014 et 020 ont été exécutés.</div>}

      <div className="ad-grid2">
        <section className="ad-card ad-pad" aria-label="Règles de la plateforme">
          <div className="ad-card-head"><h2>Règles de la plateforme</h2>{docs !== null && <Pill tone={docs ? "done" : "wait"}>{docs ? "Production" : "Phase de test"}</Pill>}</div>
          {docs === null && !failed && <State loading failText="" emptyText="" />}
          {docs !== null && <Toggle id="docs-required" label="Documents d'identité obligatoires pour devenir GP" hint="À activer avant le lancement public. Désactivé pendant la phase de test." checked={docs} disabled={busy} onChange={change} />}
          {msg && <div className={msg.type} role={msg.type === "ok" ? "status" : "alert"}>{msg.text}</div>}
        </section>

        <section className="ad-card ad-pad" aria-label="Contenu de l'application">
          <div className="ad-card-head"><h2>Contenu de l&apos;application</h2></div>
          <Link href="/admin/evenements" className="ad-todo"><span className="ad-kpi-ico o"><CalendarDays size={20} aria-hidden="true" /></span><span className="grow"><strong>Événements et annonces</strong><small>Noël, Magal de Touba, Tabaski… affichés sur l&apos;accueil</small></span></Link>
          <Link href="/admin/contenu" className="ad-todo"><span className="ad-kpi-ico g"><FileText size={20} aria-hidden="true" /></span><span className="grow"><strong>Bannière d&apos;accueil</strong><small>Images, textes et durée de défilement</small></span></Link>
        </section>
      </div>

      <form className="ad-card ad-pad" onSubmit={saveContact} aria-label="Assistance et message d'information">
        <div className="ad-card-head"><h2>Assistance et message d&apos;information</h2></div>
        <p className="ad-count">Ces informations sont visibles de tous. Laissez un champ vide pour ne rien afficher : rien n&apos;est inventé.</p>
        <div className="ad-form">
          <label className="field">E-mail d&apos;assistance<input type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} placeholder="aide@exemple.com" maxLength={120} /></label>
          <label className="field">Téléphone d&apos;assistance<input type="tel" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} placeholder="+212 6 00 00 00 00" maxLength={20} /></label>
          <label className="field">WhatsApp d&apos;assistance<input type="tel" value={c.whatsapp} onChange={(e) => setC({ ...c, whatsapp: e.target.value })} placeholder="+221 77 000 00 00" maxLength={20} /></label>
          <label className="field full">Message d&apos;information en haut de l&apos;application (maintenance, incident…)
            <textarea rows={2} maxLength={300} value={c.notice} onChange={(e) => setC({ ...c, notice: e.target.value })} placeholder="Laisser vide pour ne rien afficher" />
          </label>
        </div>
        {cMsg && <div className={cMsg.type} role={cMsg.type === "ok" ? "status" : "alert"}>{cMsg.text}</div>}
        <div><button className="btn" disabled={cBusy}>{cBusy ? <><Loader2 size={16} className="spin" aria-hidden="true" /> Enregistrement…</> : "Enregistrer"}</button></div>
      </form>

      <PrefsPicker />

      <section aria-label="Journal des actions" className="stack">
        <h2 className="ad-h2">Journal des actions administrateur</h2>
        <State loading={logs === null} empty={logs?.length === 0} failText="" emptyText="Aucune action enregistrée pour le moment." />
        {logs && logs.length > 0 && (
          <Table caption="Journal des actions" head={["Date", "Administrateur", "Action"]}>
            {logs.map((l) => (
              <tr key={l.id}>
                <td data-label="Date">{new Date(l.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</td>
                <td data-label="Administrateur">{l.actor?.full_name ?? "—"}</td>
                <td data-label="Action">{ACTION[l.action] ?? l.action}</td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </div>
  );
}
