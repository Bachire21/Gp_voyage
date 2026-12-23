"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Pencil, Trash2 } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import FormField from "@/components/FormField";
import Toggle from "@/components/Toggle";
import { compressImage, validateImage } from "@/lib/image";
import { MAX_SLIDES, SLIDER_DEFAULT, SLIDER_MAX, SLIDER_MIN, fetchSlider, slideUrl, type Slide } from "@/lib/slides";
import { supabase } from "@/lib/supabase";

type Draft = { id: string | null; title: string; subtitle: string; cta_label: string; cta_href: string; active: boolean; file: File | null; preview: string | null };
// Textes proposés par défaut pour une nouvelle diapositive (ceux de la maquette) ; à vider pour une image sans texte.
const EMPTY: Draft = { id: null, title: "Voyagez sereinement avec GP Voyage", subtitle: "Trouvez un GP fiable pour vos colis en toute confiance.", cta_label: "Découvrir", cta_href: "/trajets", active: true, file: null, preview: null };
const DURATIONS = [10, 12, 15];

// Gestion du contenu : bannière défilante de l'accueil client. Les droits sont vérifiés dans la base (fonctions admin_slide_*).
export default function Contenu() {
  const [slides, setSlides] = useState<Slide[] | null>(null);
  const [seconds, setSeconds] = useState(SLIDER_DEFAULT);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<Slide | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetchSlider();
      setSlides(r.slides);
      setSeconds(r.seconds);
      setLoadError(null);
    } catch {
      setLoadError("Impossible de charger les diapositives. Vérifiez que le script 012_slider.sql a été exécuté.");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => () => {
    if (draft?.preview) URL.revokeObjectURL(draft.preview);
  }, [draft?.preview]);

  function openNew() {
    setMessage(null);
    setFormError(null);
    setDraft({ ...EMPTY });
  }
  function openEdit(s: Slide) {
    setMessage(null);
    setFormError(null);
    setDraft({ id: s.id, title: s.title, subtitle: s.subtitle, cta_label: s.cta_label, cta_href: s.cta_href, active: s.active, file: null, preview: slideUrl(s.image_path) });
  }
  function pickFile(f: File | undefined) {
    if (!f || !draft) return;
    try {
      validateImage(f);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Photo refusée.");
      return;
    }
    setFormError(null);
    setDraft({ ...draft, file: f, preview: URL.createObjectURL(f) });
  }

  async function save() {
    if (!draft) return;
    setFormError(null);
    if (!draft.id && !draft.file) return setFormError("Choisissez une image.");
    const label = draft.cta_label.trim();
    const href = draft.cta_href.trim();
    if ((label === "") !== (href === "")) return setFormError("Renseignez le texte ET le lien du bouton, ou aucun des deux.");
    if (href && !/^(\/[^/]|\/$|https:\/\/)/.test(href)) return setFormError("Lien invalide : commencez par / (page du site) ou https://");
    setBusy(true);
    try {
      let path: string | null = null;
      if (draft.file) {
        const blob = await compressImage(draft.file, 1600);
        path = `slides/${crypto.randomUUID()}.jpg`;
        const up = await supabase().storage.from("site-media").upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw new Error("L'envoi de l'image a échoué : " + up.error.message);
      }
      const { error } = await supabase().rpc("admin_slide_save", {
        p_id: draft.id,
        p_path: path,
        p_title: draft.title,
        p_subtitle: draft.subtitle,
        p_cta_label: label,
        p_cta_href: href,
        p_active: draft.active,
      });
      if (error) throw new Error(error.message);
      setDraft(null);
      setMessage(draft.id ? "Diapositive modifiée." : "Diapositive ajoutée.");
      await load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Échec de l'enregistrement.");
    } finally {
      setBusy(false);
    }
  }

  async function run(fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) {
    setActionError(null);
    setMessage(null);
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) {
      setActionError(error.message);
      return false;
    }
    setMessage(ok);
    await load();
    return true;
  }

  const move = (s: Slide, dir: -1 | 1) => run(() => supabase().rpc("admin_slide_move", { p_id: s.id, p_dir: dir }), "Ordre modifié.");
  const setDuration = (n: number) => run(() => supabase().rpc("admin_slider_interval", { p_seconds: n }), `Durée d'affichage : ${n} secondes.`);
  async function confirmDelete() {
    if (!toDelete) return;
    let path: string | null = null;
    const ok = await run(async () => {
      const r = await supabase().rpc("admin_slide_delete", { p_id: toDelete.id });
      path = typeof r.data === "string" ? r.data : null;
      return { error: r.error };
    }, "Diapositive supprimée.");
    if (ok) {
      setToDelete(null);
      // Nettoyage du fichier image (sans importance si cela échoue : la diapositive n'existe plus).
      if (path) await supabase().storage.from("site-media").remove([path]).catch(() => undefined);
    }
  }

  const full = (slides?.length ?? 0) >= MAX_SLIDES;

  return (
    <div className="stack">
      <h1>Gestion du contenu</h1>
      <p className="muted" style={{ margin: 0 }}>
        Bannière de l&apos;accueil client : les images défilent automatiquement. Tant qu&apos;aucune diapositive n&apos;est active, une bannière par défaut est affichée.
      </p>
      {message && <div className="notice" role="status">{message}</div>}
      {actionError && <div className="error" role="alert">{actionError}</div>}
      {loadError && <div className="error" role="alert">{loadError}</div>}

      <div className="card stack">
        <strong>Durée d&apos;affichage de chaque image</strong>
        <div role="group" aria-label="Durée d'affichage" style={{ display: "flex", gap: 8 }}>
          {DURATIONS.map((n) => (
            <button key={n} type="button" className={`btn ${seconds === n ? "" : "secondary"}`} aria-pressed={seconds === n} disabled={busy} onClick={() => seconds !== n && setDuration(n)} style={{ flex: 1 }}>
              {n} s
            </button>
          ))}
        </div>
        <span className="muted">Entre {SLIDER_MIN} et {SLIDER_MAX} secondes.</span>
      </div>

      {!draft && (
        <button type="button" className="btn" onClick={openNew} disabled={full || busy || slides === null}>
          <ImagePlus size={18} aria-hidden="true" /> Ajouter une diapositive
        </button>
      )}
      {full && !draft && <span className="muted">{MAX_SLIDES} diapositives maximum : supprimez-en une pour en ajouter.</span>}

      {draft && (
        <div className="card stack" role="form" aria-label={draft.id ? "Modifier la diapositive" : "Nouvelle diapositive"}>
          <strong>{draft.id ? "Modifier la diapositive" : "Nouvelle diapositive"}</strong>
          {draft.preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={draft.preview} alt="Aperçu de l'image" style={{ width: "100%", maxHeight: 180, objectFit: "cover", borderRadius: 12 }} />
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Choisir une image" onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" className="btn secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
            <ImagePlus size={18} aria-hidden="true" /> {draft.preview ? "Changer l'image" : "Choisir une image"}
          </button>
          <span className="muted">JPEG, PNG ou WebP. Format paysage conseillé (environ 16/9) ; le texte s&apos;affiche à gauche.</span>
          <FormField id="sl-title" label="Titre" hint="Si titre, sous-titre et bouton sont vides, le texte par défaut est affiché." maxLength={80} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <FormField id="sl-sub" label="Sous-titre (facultatif)" maxLength={200} value={draft.subtitle} onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })} />
          <FormField id="sl-label" label="Texte du bouton (facultatif)" maxLength={30} value={draft.cta_label} onChange={(e) => setDraft({ ...draft, cta_label: e.target.value })} />
          <FormField id="sl-href" label="Lien du bouton" hint="Ex. /trajets ou https://…" maxLength={300} value={draft.cta_href} onChange={(e) => setDraft({ ...draft, cta_href: e.target.value })} />
          <Toggle id="sl-active" label="Afficher sur l'accueil" checked={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} />
          {formError && <div className="error" role="alert">{formError}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn" onClick={save} disabled={busy} style={{ flex: 1 }}>
              {busy ? <><Loader2 size={18} className="spin" aria-hidden="true" /> Enregistrement…</> : "Enregistrer"}
            </button>
            <button type="button" className="btn secondary" onClick={() => setDraft(null)} disabled={busy}>Annuler</button>
          </div>
        </div>
      )}

      {slides === null && !loadError && <span className="muted">Chargement…</span>}
      {slides?.length === 0 && <div className="notice">Aucune diapositive : la bannière par défaut est affichée aux visiteurs.</div>}
      {slides?.map((s, i) => (
        <div key={s.id} className="card stack" data-testid="slide-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={slideUrl(s.image_path)} alt="" style={{ width: "100%", height: 120, objectFit: "cover", borderRadius: 12 }} />
          <div>
            <strong>{s.title || "(sans titre)"}</strong>
            <div className="muted">{s.subtitle}</div>
            <div className="muted">
              {s.active ? "Affichée" : "Masquée"}{s.cta_label ? ` · Bouton « ${s.cta_label} » → ${s.cta_href}` : ""}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn secondary" aria-label={`Monter la diapositive ${i + 1}`} disabled={busy || i === 0} onClick={() => move(s, -1)}><ArrowUp size={18} aria-hidden="true" /></button>
            <button type="button" className="btn secondary" aria-label={`Descendre la diapositive ${i + 1}`} disabled={busy || i === slides.length - 1} onClick={() => move(s, 1)}><ArrowDown size={18} aria-hidden="true" /></button>
            <button type="button" className="btn secondary" onClick={() => openEdit(s)} disabled={busy}><Pencil size={18} aria-hidden="true" /> Modifier</button>
            <button type="button" className="btn secondary" onClick={() => setToDelete(s)} disabled={busy}><Trash2 size={18} aria-hidden="true" /> Supprimer</button>
          </div>
        </div>
      ))}

      {toDelete && (
        <ConfirmDialog
          title="Supprimer cette diapositive ?"
          text="L'image sera supprimée définitivement."
          confirmLabel="Supprimer"
          danger
          busy={busy}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  );
}
