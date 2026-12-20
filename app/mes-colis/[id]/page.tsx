"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { STATUS_LABEL, dateFr, money } from "@/lib/format";
import StatusTimeline from "@/components/StatusTimeline";
import ConfirmDialog from "@/components/ConfirmDialog";
import { HistoryRow, fetchHistory, nextAction } from "@/lib/transport";
import { parcelTypeLabel } from "@/lib/requests";

type Req = {
  id: string;
  status: string;
  weight_kg: number;
  description: string;
  declared_value_eur: number;
  transport_price: number;
  service_fee: number;
  currency: string;
  sender_id: string;
  parcel_type: string | null;
  quantity: number;
  dimensions: string | null;
  instructions: string | null;
  desired_date: string | null;
  trips: { from_city: string; to_city: string; flight_date: string; traveler_id: string; profiles: { full_name: string } | null };
};
type Contacts = { pickup_address: string; delivery_address: string; recipient_first_name: string; recipient_last_name: string; recipient_phone: string; recipient_note: string | null };
type Msg = { id: string; author_id: string; body: string; created_at: string };

export default function Suivi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [req, setReq] = useState<Req | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [showReport, setShowReport] = useState(false);
  const [contacts, setContacts] = useState<Contacts | null>(null);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [note, setNote] = useState("");
  const [askCancel, setAskCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  const load = useCallback(async () => {
    const { data: u } = await supabase().auth.getUser();
    if (!u.user) {
      router.push("/connexion");
      return;
    }
    setUid(u.user.id);
    const { data } = await supabase()
      .from("shipment_requests")
      .select("id, status, weight_kg, description, declared_value_eur, transport_price, service_fee, currency, sender_id, parcel_type, quantity, dimensions, instructions, desired_date, trips(from_city, to_city, flight_date, traveler_id, profiles(full_name))")
      .eq("id", id)
      .single();
    setReq(data && (data as unknown as Req).trips ? (data as unknown as Req) : null);
    const { data: c } = await supabase().from("delivery_codes").select("code").eq("request_id", id).maybeSingle();
    setCode(c?.code ?? null);
    const { data: m } = await supabase().from("messages").select("id, author_id, body, created_at").eq("request_id", id).order("created_at");
    setMsgs((m as Msg[]) ?? []);
    const { data: r } = await supabase().from("reviews").select("id").eq("request_id", id).eq("author_id", u.user.id);
    setReviewed((r?.length ?? 0) > 0);
    const { data: ct } = await supabase()
      .from("request_contacts")
      .select("pickup_address, delivery_address, recipient_first_name, recipient_last_name, recipient_phone, recipient_note")
      .eq("request_id", id)
      .maybeSingle();
    setContacts((ct as Contacts) ?? null);
    try {
      setHistory(await fetchHistory(id));
    } catch {
      /* l'historique reste celui déjà chargé */
    }
  }, [id, router]);

  useEffect(() => {
    (async () => {
      const { data: ph } = await supabase().from("request_photos").select("path").eq("request_id", id).order("created_at");
      const paths = (ph ?? []).map((x: { path: string }) => x.path);
      if (paths.length === 0) return;
      const { data: signed } = await supabase().storage.from("parcel-photos").createSignedUrls(paths, 600);
      setPhotoUrls((signed ?? []).map((x: { signedUrl: string }) => x.signedUrl).filter(Boolean) as string[]);
    })();
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  if (!req || !uid) return <main>Chargement…</main>;

  const isTraveler = req.trips.traveler_id === uid;
  const otherName = isTraveler ? "l'expéditeur" : req.trips.profiles?.full_name ?? "le voyageur";
  const otherId = isTraveler ? req.sender_id : req.trips.traveler_id;
  const total = Number(req.transport_price) + Number(req.service_fee);

  async function sendMsg(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const { error } = await supabase().from("messages").insert({ request_id: id, author_id: uid, body: text.trim() });
    if (error) setInfo({ type: "error", text: error.message });
    else {
      setText("");
      load();
    }
  }

  async function respond(accept: boolean) {
    const { error } = await supabase().rpc("respond_request", { p_request: id, p_accept: accept });
    if (error) setInfo({ type: "error", text: error.message });
    else load();
  }

  async function confirm() {
    setBusy(true);
    const { data, error } = await supabase().rpc("confirm_delivery", { p_request: id, p_code: codeInput.trim() });
    setBusy(false);
    if (error) setInfo({ type: "error", text: error.message });
    else if (data === "ok") {
      setInfo({ type: "ok", text: "Livraison confirmée. Merci !" });
      setCodeInput("");
    } else if (data === "locked") setInfo({ type: "error", text: "Trop d'essais. Réessayez dans 15 minutes." });
    else setInfo({ type: "error", text: "Code incorrect. Vérifiez-le avec le destinataire." });
    load();
  }

  async function advance(to: string) {
    setBusy(true);
    const { error } = await supabase().rpc("advance_request", { p_request: id, p_to: to, p_note: note.trim() || null });
    setBusy(false);
    if (error) setInfo({ type: "error", text: error.message });
    else {
      setNote("");
      setInfo({ type: "ok", text: "Étape enregistrée. Le client est prévenu." });
    }
    load();
  }

  async function cancel() {
    setAskCancel(false);
    setBusy(true);
    const { error } = await supabase().rpc("cancel_request", { p_request: id, p_note: null });
    setBusy(false);
    if (error) setInfo({ type: "error", text: error.message });
    else setInfo({ type: "ok", text: "La demande est annulée." });
    load();
  }

  async function review(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase().from("reviews").insert({
      request_id: id,
      author_id: uid,
      target_id: otherId,
      rating: Number(rating),
      comment: comment || null,
    });
    if (error) setInfo({ type: "error", text: error.message });
    else {
      setInfo({ type: "ok", text: "Avis envoyé." });
      load();
    }
  }

  async function report(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase().rpc("report_incident", { p_request: id, p_reason: reportReason });
    if (error) setInfo({ type: "error", text: error.message });
    else {
      setInfo({ type: "ok", text: "Signalement envoyé. L'autre personne est prévenue." });
      setShowReport(false);
      load();
    }
  }

  return (
    <main className="stack">
      <Link href="/mes-colis" className="back">← Mes colis</Link>
      <h1>{req.trips.from_city} → {req.trips.to_city}</h1>

      <section className="card stack">
        <div className="row"><span className="muted">Statut</span><strong>{STATUS_LABEL[req.status] ?? req.status}</strong></div>
        <div className="row"><span className="muted">Vol</span><span>{dateFr(req.trips.flight_date)}</span></div>
        <div className="row"><span className="muted">Colis</span><span>{req.weight_kg} kg · {req.description}</span></div>
        <div className="row"><span className="muted">Total</span><span className="price">{money(total, req.currency)}</span></div>
      </section>

      <section className="card stack">
        <h2>Détails du colis</h2>
        <div className="row"><span className="muted">Type</span><span>{parcelTypeLabel(req.parcel_type)} · {req.quantity} ×</span></div>
        {req.dimensions && <div className="row"><span className="muted">Dimensions</span><span>{req.dimensions}</span></div>}
        {req.instructions && <div className="row"><span className="muted">Instructions</span><span>{req.instructions}</span></div>}
        {req.desired_date && <div className="row"><span className="muted">Date souhaitée</span><span>{dateFr(req.desired_date)}</span></div>}
        {photoUrls.length > 0 && (
          <div className="photos">
            {photoUrls.map((u, i) => (
              <a className="photo" key={u} href={u} target="_blank" rel="noopener noreferrer" aria-label={`Photo ${i + 1} du colis`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt={`Photo ${i + 1} du colis`} />
              </a>
            ))}
          </div>
        )}
      </section>

      <section className="card stack">
        <h2>Récupération et livraison</h2>
        {contacts ? (
          <div className="contact-grid">
            <div className="row"><span className="muted">Récupération</span><span>{contacts.pickup_address}</span></div>
            <div className="row"><span className="muted">Livraison</span><span>{contacts.delivery_address}</span></div>
            <div className="row"><span className="muted">Destinataire</span><span>{contacts.recipient_first_name} {contacts.recipient_last_name}</span></div>
            <div className="row"><span className="muted">Téléphone</span><a className="inline-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }} href={`tel:${contacts.recipient_phone}`}>{contacts.recipient_phone}</a></div>
            {contacts.recipient_note && <div className="row"><span className="muted">Précisions</span><span>{contacts.recipient_note}</span></div>}
          </div>
        ) : (
          <span className="muted">
            {isTraveler && req.status === "pending"
              ? "Les adresses et les coordonnées du destinataire sont visibles après votre acceptation."
              : "Ces informations ne sont plus affichées pour cette demande."}
          </span>
        )}
      </section>

      {info && <div className={info.type} role={info.type === "error" ? "alert" : "status"}>{info.text}</div>}

      <StatusTimeline status={req.status} history={history} />

      {isTraveler && nextAction(req.status) && (
        <div className="card stack">
          <h2>Étape suivante</h2>
          <label className="field">
            Note pour le client (facultatif)
            <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button className="btn" disabled={busy} onClick={() => advance(nextAction(req.status)!.to)}>{nextAction(req.status)!.label}</button>
        </div>
      )}

      {isTraveler && req.status === "pending" && (
        <div className="card stack">
          <h2>Cette demande vous concerne</h2>
          <span className="muted">Vous pouvez ouvrir et contrôler le colis à la remise. Refusez tout objet interdit.</span>
          <button className="btn" onClick={() => respond(true)}>Accepter</button>
          <button className="btn secondary" onClick={() => respond(false)}>Refuser</button>
        </div>
      )}

      {!isTraveler && code && ["accepted", "paid", "handed_over", "picked_up", "in_transit", "arrived"].includes(req.status) && (
        <div className="card stack">
          <h2>Code de livraison</h2>
          <div className="code" aria-label={`Code ${code.split("").join(" ")}`}>{code}</div>
          <span className="muted">Donnez ce code au destinataire. Il le remet au voyageur à la réception pour confirmer la livraison. Ne le donnez jamais avant d'avoir reçu votre colis.</span>
        </div>
      )}

      {isTraveler && req.status === "arrived" && (
        <div className="card stack">
          <h2>Confirmer la livraison</h2>
          <label className="field">
            Code donné par le destinataire
            <input inputMode="numeric" maxLength={6} value={codeInput} onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ""))} />
          </label>
          <button className="btn" onClick={confirm} disabled={busy || codeInput.length < 4}>Confirmer</button>
          <span className="muted">Le code est vérifié par le serveur. Après 5 essais incorrects, la saisie est bloquée 15 minutes.</span>
        </div>
      )}

      {["pending", "accepted", "paid"].includes(req.status) && (
        <button className="btn secondary" disabled={busy} onClick={() => setAskCancel(true)}>Annuler la demande</button>
      )}
      {askCancel && (
        <ConfirmDialog
          title="Annuler cette demande ?"
          text="L'autre personne sera prévenue. Cette action est définitive."
          confirmLabel="Oui, annuler"
          danger
          onConfirm={cancel}
          onCancel={() => setAskCancel(false)}
        />
      )}

      {["delivered", "closed"].includes(req.status) && !reviewed && (
        <form className="card stack" onSubmit={review}>
          <h2>Laisser un avis sur {otherName}</h2>
          <label className="field">
            Note
            <select value={rating} onChange={(e) => setRating(e.target.value)}>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} sur 5</option>)}
            </select>
          </label>
          <label className="field">
            Commentaire (facultatif)
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} />
          </label>
          <button className="btn">Envoyer mon avis</button>
        </form>
      )}

      <section className="card stack">
        <h2>Messages</h2>
        <div className="notice">Gardez vos échanges et vos paiements sur GP. Ne payez jamais en dehors de la plateforme.</div>
        <div className="stack" role="log" aria-label="Conversation">
          {msgs.length === 0 && <span className="muted">Aucun message pour l'instant.</span>}
          {msgs.map((m) => (
            <div key={m.id} className={`bubble ${m.author_id === uid ? "me" : "them"}`}>{m.body}</div>
          ))}
        </div>
        <form className="row" onSubmit={sendMsg}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Écrire un message" aria-label="Votre message" />
          <button className="btn" style={{ width: 110 }}>Envoyer</button>
        </form>
      </section>

      {!showReport ? (
        <button className="btn secondary" style={{ color: "var(--alert)", borderColor: "var(--alert)" }} onClick={() => setShowReport(true)}>
          Signaler un problème
        </button>
      ) : (
        <form className="card stack" onSubmit={report}>
          <h2>Signaler un problème</h2>
          <label className="field">
            Que s'est-il passé ?
            <textarea value={reportReason} onChange={(e) => setReportReason(e.target.value)} required />
          </label>
          <button className="btn danger">Envoyer le signalement</button>
        </form>
      )}
    </main>
  );
}
