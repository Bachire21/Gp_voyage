"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { rpcAdmin } from "@/lib/admin";
import { supabase } from "@/lib/supabase";
import { AppEvent, EVENT_TEMPLATES } from "@/lib/events";
import { PageHead, Pill, State, Table } from "@/components/admin/ui";

const AUD: Record<string, string> = { all: "Tout le monde", client: "Clients", gp: "Voyageurs GP" };
const KIND: Record<string, string> = { event: "Événement", info: "Information", alert: "Alerte" };
// Valeur d'un champ datetime-local (heure locale) <-> ISO
const toLocal = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const today = (h: number) => { const d = new Date(); d.setHours(h, 0, 0, 0); return toLocal(d.toISOString()); };

type Form = { id: string | null; title: string; message: string; kind: string; emoji: string; link: string; audience: string; starts: string; ends: string; active: boolean };
const blank = (): Form => ({ id: null, title: "", message: "", kind: "event", emoji: "", link: "", audience: "all", starts: today(0), ends: toLocal(new Date(Date.now() + 3 * 864e5).toISOString()), active: true });

// Événements et annonces affichés dans l'application (Noël, Magal de Touba, Tabaski, informations…).
export default function Evenements() {
  const [rows, setRows] = useState<AppEvent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [f, setF] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase().from("app_events").select("id, title, message, kind, emoji, link_url, audience, starts_at, ends_at, active").order("starts_at", { ascending: false });
    if (error) setFailed(true); else { setFailed(false); setRows((data as AppEvent[]) ?? []); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const state = (e: AppEvent): [string, "done" | "wait" | "other"] => {
    const now = Date.now();
    if (!e.active) return ["Désactivé", "other"];
    if (new Date(e.ends_at).getTime() < now) return ["Terminé", "other"];
    if (new Date(e.starts_at).getTime() > now) return ["Programmé", "wait"];
    return ["En cours", "done"];
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f) return;
    setBusy(true); setMsg(null);
    try {
      await rpcAdmin("admin_event_save", { p_id: f.id, p_title: f.title, p_message: f.message, p_kind: f.kind, p_emoji: f.emoji, p_link: f.link, p_audience: f.audience, p_starts: new Date(f.starts).toISOString(), p_ends: new Date(f.ends).toISOString(), p_active: f.active });
      setMsg({ type: "ok", text: "Événement enregistré." });
      setF(null);
      await load();
    } catch (err) { setMsg({ type: "error", text: (err as Error).message }); } finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("Supprimer cet événement ?")) return;
    try { await rpcAdmin("admin_event_delete", { p_id: id }); setMsg({ type: "ok", text: "Événement supprimé." }); await load(); }
    catch (err) { setMsg({ type: "error", text: (err as Error).message }); }
  }
  const edit = (e: AppEvent) => { setMsg(null); setF({ id: e.id, title: e.title, message: e.message, kind: e.kind, emoji: e.emoji ?? "", link: e.link_url ?? "", audience: e.audience, starts: toLocal(e.starts_at), ends: toLocal(e.ends_at), active: e.active }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const set = (k: keyof Form, v: string | boolean) => setF((x) => (x ? { ...x, [k]: v } : x));

  return (
    <div className="stack">
      <PageHead title="Événements et annonces" sub="Un bandeau s'affiche sur l'accueil entre la date de début et la date de fin, puis disparaît tout seul"
        actions={!f && <button type="button" className="btn" onClick={() => { setMsg(null); setF(blank()); }}><Plus size={18} aria-hidden="true" />&nbsp;Nouvel événement</button>} />
      {msg && <div className={msg.type} role={msg.type === "ok" ? "status" : "alert"}>{msg.text}</div>}

      {f && (
        <form className="ad-card ad-pad" onSubmit={save}>
          <div className="ad-card-head"><h2>{f.id ? "Modifier l'événement" : "Nouvel événement"}</h2></div>
          {!f.id && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="ad-label">Partir d&apos;un modèle (texte seulement : choisissez ensuite les dates)</span>
              <div className="ad-seg" role="group" aria-label="Modèles">
                {EVENT_TEMPLATES.map((t) => <button key={t.label} type="button" onClick={() => setF((x) => (x ? { ...x, title: t.title, message: t.message, emoji: t.emoji } : x))}>{t.emoji} {t.label}</button>)}
              </div>
            </div>
          )}
          <div className="ad-form">
            <label className="field full">Titre
              <input value={f.title} maxLength={80} onChange={(e) => set("title", e.target.value)} required minLength={3} />
            </label>
            <label className="field full">Message
              <textarea rows={3} maxLength={400} value={f.message} onChange={(e) => set("message", e.target.value)} required minLength={3} />
            </label>
            <label className="field">Début
              <input type="datetime-local" value={f.starts} onChange={(e) => set("starts", e.target.value)} required />
            </label>
            <label className="field">Fin
              <input type="datetime-local" value={f.ends} onChange={(e) => set("ends", e.target.value)} required />
            </label>
            <label className="field">Pour qui
              <select value={f.audience} onChange={(e) => set("audience", e.target.value)}>{Object.entries(AUD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
            <label className="field">Type
              <select value={f.kind} onChange={(e) => set("kind", e.target.value)}>{Object.entries(KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
            <label className="field">Emoji (facultatif)
              <input value={f.emoji} maxLength={8} onChange={(e) => set("emoji", e.target.value)} placeholder="🎄" />
            </label>
            <label className="field">Lien (facultatif)
              <input value={f.link} onChange={(e) => set("link", e.target.value)} placeholder="/trajets ou https://…" />
            </label>
            <label className="ad-check"><input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} /> Activé</label>
          </div>
          <div className="ad-preview" aria-label="Aperçu">
            <span className="ad-label">Aperçu</span>
            <div className={`ev ev-${f.kind}`}><div className="ev-main"><span className="ev-emoji" aria-hidden="true">{f.emoji || (f.kind === "alert" ? "⚠️" : f.kind === "info" ? "ℹ️" : "🎉")}</span><span className="ev-text"><strong>{f.title || "Titre"}</strong><span>{f.message || "Message"}</span></span></div></div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn" disabled={busy}>{busy ? <><Loader2 size={16} className="spin" aria-hidden="true" /> Enregistrement…</> : "Enregistrer"}</button>
            <button type="button" className="btn secondary" disabled={busy} onClick={() => setF(null)}>Annuler</button>
          </div>
        </form>
      )}

      <State failed={failed} loading={!failed && rows === null} empty={rows?.length === 0} failText="Impossible de charger les événements. Vérifiez que le script 020_evenements_reglages.sql a été exécuté." emptyText="Aucun événement. Créez-en un avec « Nouvel événement »." />
      {rows && rows.length > 0 && (
        <Table caption="Événements" head={["Événement", "Public", "Période", "État", ""]}>
          {rows.map((e) => {
            const [label, tone] = state(e);
            return (
              <tr key={e.id}>
                <td data-label="Événement"><strong>{e.emoji} {e.title}</strong></td>
                <td data-label="Public">{AUD[e.audience]}</td>
                <td data-label="Période">{new Date(e.starts_at).toLocaleDateString("fr-FR")} → {new Date(e.ends_at).toLocaleDateString("fr-FR")}</td>
                <td data-label="État"><Pill tone={tone}>{label}</Pill></td>
                <td className="ad-act"><button type="button" className="ad-link" onClick={() => edit(e)}>Modifier</button><button type="button" className="ad-link danger" onClick={() => remove(e.id)}>Supprimer</button></td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}
