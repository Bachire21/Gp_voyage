"use client";

import { loc } from "@/lib/i18n";
import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { mapLink } from "@/lib/geo";
import { STATUS_LABEL, dateFr, money } from "@/lib/format";
import StatusTimeline from "@/components/StatusTimeline";
import InvoiceButton from "@/components/InvoiceButton";
import { INVOICE_STATUSES } from "@/lib/invoice";
import { MessageCircle } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import { HistoryRow, fetchHistory, nextAction } from "@/lib/transport";
import { estimateReq, sizeLabel, expireStaleRequests, handoverLabel, parcelTypeLabel, RESPONSE_HOURS, responseDeadline } from "@/lib/requests";
import DeliveryDetailsForm from "@/components/DeliveryDetailsForm";
import HandoverCard, { Agreement } from "@/components/HandoverCard";
import CodeEntry from "@/components/CodeEntry";
import ClientCodeCard from "@/components/ClientCodeCard";

const REPORT_CATS = ["Retard", "Colis endommagé", "Colis perdu", "Voyageur injoignable", "Prix ou paiement", "Autre"];

type Req = {
  id: string;
  created_at: string;
  trip_id: string | null;
  status: string;
  weight_kg: number;
  description: string;
  declared_value_eur: number;
  transport_price: number | null;
  service_fee: number | null;
  currency: string | null;
  sender_id: string;
  from_city: string;
  to_city: string;
  mode: string;
  parcel_type: string | null;
  quantity: number;
  dimensions: string | null;
  instructions: string | null;
  desired_date: string | null;
  trips: { flight_date: string; traveler_id: string; profiles: { full_name: string } | null } | null;
};
type Proposal = {
  id: string;
  status: string;
  price_per_kg: number;
  message: string | null;
  traveler_id: string;
  trips: { flight_date: string; currency: string } | null;
  profiles: { full_name: string; rating_avg: number | null; deliveries_count: number } | null;
};
type MyTrip = { id: string; flight_date: string; kg_left: number; price_per_kg: number; currency: string; doc_price?: number | null };
const OPEN = ["awaiting_gp", "proposals_received"];
type MyReport = { id: string; reason: string; status: string; created_at: string; resolution_note?: string | null };
type Contacts = { pickup_lat?: number | null; pickup_lng?: number | null; delivery_lat?: number | null; delivery_lng?: number | null; pickup_city?: string | null; delivery_city?: string | null; handover_mode?: string | null; pickup_address: string | null; delivery_address: string | null; recipient_first_name: string | null; recipient_last_name: string | null; recipient_phone: string | null; recipient_note: string | null };
type Msg = { id: string; author_id: string; body: string; created_at: string };

export default function Suivi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [uid, setUid] = useState<string | null>(null);
  const [req, setReq] = useState<Req | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [pickupCode, setPickupCode] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [showReport, setShowReport] = useState(false);
  const [reportCat, setReportCat] = useState("");
  const [myReports, setMyReports] = useState<MyReport[]>([]);
  const [contacts, setContacts] = useState<Contacts | null>(null);
  const [agreement, setAgreement] = useState<Agreement>(null);
  const [editDetails, setEditDetails] = useState(false);
  const expiredOnce = useRef(false);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [note, setNote] = useState("");
  const [askCancel, setAskCancel] = useState(false);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [myTrips, setMyTrips] = useState<MyTrip[]>([]);
  const [propTrip, setPropTrip] = useState("");
  const [propPrice, setPropPrice] = useState("");
  const [propMsg, setPropMsg] = useState("");
  const [choosing, setChoosing] = useState<Proposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  const load = useCallback(async () => {
    const { data: u } = await supabase().auth.getUser();
    if (!u.user) {
      router.push("/connexion");
      return;
    }
    setUid(u.user.id);
    if (!expiredOnce.current) { expiredOnce.current = true; await expireStaleRequests(); }
    const { data } = await supabase()
      .from("shipment_requests")
      .select("id, created_at, trip_id, status, weight_kg, description, declared_value_eur, transport_price, service_fee, currency, sender_id, from_city, to_city, mode, parcel_type, quantity, dimensions, instructions, desired_date, trips(flight_date, traveler_id, profiles!traveler_id(full_name))")
      .eq("id", id)
      .single();
    const row = data && (data as unknown as Req).id ? (data as unknown as Req) : null;
    setReq(row);
    if (row && row.mode === "open") {
      const sb = supabase();
      const { data: pr } = await sb
        .from("proposals")
        .select("id, status, price_per_kg, message, traveler_id, trips(flight_date, currency), profiles!traveler_id(full_name, rating_avg, deliveries_count)")
        .eq("request_id", id)
        .order("created_at");
      setProposals((pr as unknown as Proposal[]) ?? []);
      if (row.sender_id !== u.user.id && OPEN.includes(row.status)) {
        const { data: mt } = await sb
          .from("trips")
          .select("id, flight_date, kg_left, price_per_kg, currency")
          .eq("traveler_id", u.user.id)
          .eq("status", "open")
          .eq("from_city", row.from_city)
          .eq("to_city", row.to_city)
          .gte("kg_left", row.weight_kg)
          .gte("flight_date", new Date().toISOString().slice(0, 10))
          .order("flight_date");
        let mine2 = ((mt as MyTrip[]) ?? []).filter((t) => !row.desired_date || row.desired_date <= t.flight_date);
        if (row.parcel_type === "documents" && mine2.length) {
          // Tarif document (script 023), lu à part : absent si le script n'est pas installé.
          const dp = await sb.from("trips").select("id, doc_price").in("id", mine2.map((t) => t.id));
          if (!dp.error && dp.data) { const m = new Map((dp.data as { id: string; doc_price: number | null }[]).map((d) => [d.id, d.doc_price])); mine2 = mine2.map((t) => ({ ...t, doc_price: m.get(t.id) ?? null })); }
        }
        setMyTrips(mine2);
      }
    }
    let { data: c } = await supabase().from("delivery_codes").select("code, pickup_code").eq("request_id", id).maybeSingle();
    if (!c) c = (await supabase().from("delivery_codes").select("code").eq("request_id", id).maybeSingle()).data as typeof c; // pickup_code absent tant que 017 n'est pas exécuté
    setCode(c?.code ?? null);
    setPickupCode((c as { pickup_code?: string } | null)?.pickup_code ?? null);
    const { data: m } = await supabase().from("messages").select("id, author_id, body, created_at").eq("request_id", id).order("created_at");
    setMsgs((m as Msg[]) ?? []);
    if (((m as Msg[]) ?? []).length > 0) supabase().rpc("mark_conversation_read", { p_request: id }).then(() => {});
    const { data: r } = await supabase().from("reviews").select("id").eq("request_id", id).eq("author_id", u.user.id);
    setReviewed((r?.length ?? 0) > 0);
    const cols = "pickup_address, delivery_address, recipient_first_name, recipient_last_name, recipient_phone, recipient_note";
    let ct = (await supabase().from("request_contacts").select(`pickup_lat, pickup_lng, delivery_lat, delivery_lng, pickup_city, delivery_city, handover_mode, ${cols}`).eq("request_id", id).maybeSingle()).data;
    if (!ct) ct = (await supabase().from("request_contacts").select(`pickup_city, delivery_city, handover_mode, ${cols}`).eq("request_id", id).maybeSingle()).data;
    if (!ct) ct = (await supabase().from("request_contacts").select(`handover_mode, ${cols}`).eq("request_id", id).maybeSingle()).data;
    if (!ct) ct = (await supabase().from("request_contacts").select(cols).eq("request_id", id).maybeSingle()).data; // colonne absente tant que le script 015 n'est pas exécuté
    setContacts((ct as Contacts) ?? null);
    try {
      setHistory(await fetchHistory(id));
    } catch {
      /* l'historique reste celui déjà chargé */
    }
    supabase().from("handover_agreements").select("mode, place, when_text, proposed_by, proposed_at, confirmed_at").eq("request_id", id).maybeSingle()
      .then((ha: { error: unknown; data: unknown }) => setAgreement(!ha.error && ha.data && typeof ha.data === "object" && !Array.isArray(ha.data) ? (ha.data as Agreement) : null), () => setAgreement(null));
    supabase().from("reports").select("id, reason, status, created_at, resolution_note").eq("request_id", id).eq("author_id", u.user.id).order("created_at", { ascending: false })
      .then(async (rp: { error: unknown; data: unknown }) => {
        if (!rp.error && Array.isArray(rp.data)) return setMyReports(rp.data as MyReport[]);
        // colonne absente (018 non exécuté) : lecture sans la réponse
        const fb = await supabase().from("reports").select("id, reason, status, created_at").eq("request_id", id).eq("author_id", u.user.id).order("created_at", { ascending: false });
        setMyReports(!fb.error && Array.isArray(fb.data) ? (fb.data as MyReport[]) : []);
      }, () => setMyReports([]));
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

  const isSender = req.sender_id === uid;
  const isTraveler = req.trips?.traveler_id === uid;
  const isOutsider = !isSender && !isTraveler; // GP qui consulte une demande ouverte
  const isOpen = OPEN.includes(req.status);
  const otherName = isTraveler ? "l'expéditeur" : req.trips?.profiles?.full_name ?? "le voyageur";
  const otherId = isTraveler ? req.sender_id : req.trips?.traveler_id ?? "";
  const total = req.transport_price !== null ? Number(req.transport_price) + Number(req.service_fee) : null;
  const pending = proposals.filter((p) => p.status === "pending");
  const mine = proposals.find((p) => p.traveler_id === uid);
  const selTrip = myTrips.find((t) => t.id === (propTrip || myTrips[0]?.id));
  const isDocReq = req.parcel_type === "documents";
  const unitWord = isDocReq ? "document" : "kg";
  const priceNum = Number(propPrice || (isDocReq ? selTrip?.doc_price : selTrip?.price_per_kg) || 0);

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

  async function confirm(c: string) {
    setBusy(true);
    const { data, error } = await supabase().rpc("confirm_delivery", { p_request: id, p_code: c.trim() });
    setBusy(false);
    if (error) setInfo({ type: "error", text: error.message });
    else if (data === "ok") setInfo({ type: "ok", text: "Livraison confirmée. Merci !" });
    else if (data === "locked") setInfo({ type: "error", text: "Trop d'essais. Réessayez dans 15 minutes." });
    else setInfo({ type: "error", text: "Code incorrect. Vérifiez-le avec le destinataire." });
    load();
  }

  async function confirmPickup(c: string) {
    setBusy(true);
    const { data, error } = await supabase().rpc("confirm_pickup", { p_request: id, p_code: c.trim() });
    setBusy(false);
    if (error) setInfo({ type: "error", text: error.message });
    else if (data === "ok") setInfo({ type: "ok", text: "Prise en charge validée : le colis est maintenant sous votre responsabilité." });
    else if (data === "locked") setInfo({ type: "error", text: "Trop d'essais. Réessayez dans 15 minutes." });
    else setInfo({ type: "error", text: "Code incorrect. Demandez au client de vous montrer son QR code." });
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

  async function choose() {
    if (!choosing) return;
    const pid = choosing.id;
    setChoosing(null);
    setBusy(true);
    const { error } = await supabase().rpc("choose_proposal", { p_proposal: pid });
    setBusy(false);
    if (error) setInfo({ type: "error", text: error.message });
    else setInfo({ type: "ok", text: "GP sélectionné. Les autres propositions sont refusées et le GP est prévenu." });
    load();
  }

  async function sendProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!selTrip || !(priceNum > 0)) return;
    setBusy(true);
    const { error } = await supabase().rpc("propose", { p_request: id, p_trip: selTrip.id, p_price: priceNum, p_message: propMsg.trim() || null });
    setBusy(false);
    if (error) setInfo({ type: "error", text: error.message });
    else {
      setInfo({ type: "ok", text: "Proposition envoyée. Le client est prévenu." });
      setPropMsg("");
    }
    load();
  }

  async function withdraw(pid: string) {
    setBusy(true);
    const { error } = await supabase().rpc("withdraw_proposal", { p_proposal: pid });
    setBusy(false);
    if (error) setInfo({ type: "error", text: error.message });
    else setInfo({ type: "ok", text: "Proposition retirée." });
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
    if (!reportCat) { setInfo({ type: "error", text: "Choisissez le type de problème." }); return; }
    const { error } = await supabase().rpc("report_incident", { p_request: id, p_reason: `[${reportCat}] ${reportReason.trim()}` });
    if (error) setInfo({ type: "error", text: error.message });
    else {
      setInfo({ type: "ok", text: "Signalement enregistré. L'autre personne est prévenue et l'équipe SAMA-GP peut le consulter." });
      setShowReport(false);
      setReportCat("");
      setReportReason("");
      load();
    }
  }

  return (
    <main className="stack">
      <Link href="/mes-colis" className="back">← Mes colis</Link>
      <h1>{req.from_city} → {req.to_city}</h1>

      <section className="card stack">
        <div className="row"><span className="muted">Statut</span><strong>{STATUS_LABEL[req.status] ?? req.status}</strong></div>
        <div className="row"><span className="muted">Vol</span><span>{req.trips ? dateFr(req.trips.flight_date) : "Selon le GP choisi"}</span></div>
        <div className="row"><span className="muted">Colis</span><span>{sizeLabel(req)} · {req.description}</span></div>
        <div className="row"><span className="muted">Total</span>{total !== null && req.currency ? <span className="price">{money(total, req.currency)}</span> : <span className="muted">À définir selon la proposition choisie</span>}</div>
      </section>

      {info && <div className={info.type} role={info.type === "error" ? "alert" : "status"}>{info.text}</div>}

      <StatusTimeline status={req.status} history={history} />

      {isSender && req.mode === "open" && isOpen && (
        <section className="card stack">
          <h2>Propositions des GP</h2>
          {pending.length === 0 && <div className="notice">Aucune proposition pour le moment. Les GP compatibles ont été prévenus.</div>}
          {pending.map((p) => {
            const est = estimateReq(req, p.price_per_kg);
            const cur = p.trips?.currency ?? "EUR";
            return (
              <div key={p.id} className="card stack" style={{ marginBottom: 0 }}>
                <div className="row">
                  <Link href={`/profil/${p.traveler_id}`} className="inline-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}><strong>{p.profiles?.full_name ?? "GP"}</strong></Link>
                  <span className="muted">{p.profiles?.rating_avg ? `${p.profiles.rating_avg} sur 5` : "Nouveau voyageur"}</span>
                </div>
                {p.trips && <span className="muted">Vol le {dateFr(p.trips.flight_date)} · {money(p.price_per_kg, cur)} / {unitWord}</span>}
                {p.message && <span>« {p.message} »</span>}
                <div className="row"><span className="muted">Transport + frais (10 %)</span><span className="price">{money(est.total, cur)}</span></div>
                <button className="btn" disabled={busy} onClick={() => setChoosing(p)}>Choisir ce GP</button>
              </div>
            );
          })}
        </section>
      )}

      {isOutsider && req.mode === "open" && (
        <section className="card stack">
          <h2>Votre proposition</h2>
          {mine && mine.status === "pending" && isOpen && (
            <>
              <div className="row"><span className="muted">Tarif proposé</span><strong>{money(mine.price_per_kg, mine.trips?.currency ?? "EUR")} / {unitWord}</strong></div>
              {mine.message && <span className="muted">« {mine.message} »</span>}
              <span className="muted">En attente du choix du client.</span>
              <button className="btn secondary" disabled={busy} onClick={() => withdraw(mine.id)}>Retirer ma proposition</button>
            </>
          )}
          {mine && mine.status === "accepted" && <div className="notice">Votre proposition a été retenue.</div>}
          {mine && mine.status === "declined" && <div className="notice">Une autre proposition a été retenue ou la demande a été annulée.</div>}
          {isOpen && !(mine && mine.status === "pending") && myTrips.length === 0 && (
            <div className="notice">Aucun de vos trajets n&apos;est compatible avec cette demande (sens, date, kilos disponibles).</div>
          )}
          {isOpen && !(mine && mine.status === "pending") && myTrips.length > 0 && (
            <form className="stack" onSubmit={sendProposal}>
              <label className="field">
                Trajet proposé
                <select value={selTrip?.id ?? ""} onChange={(e) => { setPropTrip(e.target.value); setPropPrice(""); }}>
                  {myTrips.map((t) => <option key={t.id} value={t.id}>Vol le {dateFr(t.flight_date)} · {t.kg_left} kg disponibles</option>)}
                </select>
              </label>
              <label className="field">
                {isDocReq ? "Tarif par document" : "Tarif par kilo"} ({selTrip?.currency})
                <input type="number" inputMode="decimal" min="0.5" step="0.5" value={propPrice || (isDocReq ? selTrip?.doc_price : selTrip?.price_per_kg) || ""} onChange={(e) => setPropPrice(e.target.value)} />
              </label>
              <label className="field">
                Message pour le client (facultatif)
                <textarea maxLength={300} value={propMsg} onChange={(e) => setPropMsg(e.target.value)} />
              </label>
              {selTrip && priceNum > 0 && <div className="row"><span className="muted">Total pour le client (10 % de frais inclus)</span><span className="price">{money(estimateReq(req, priceNum).total, selTrip.currency)}</span></div>}
              <button className="btn" disabled={busy || !(priceNum > 0)}>Envoyer ma proposition</button>
              <span className="muted">Le client choisit une seule proposition. Les coordonnées du destinataire sont visibles après sa sélection.</span>
            </form>
          )}
        </section>
      )}

      {choosing && (
        <ConfirmDialog
          title="Choisir ce GP ?"
          text={`Tarif final : ${money(estimateReq(req, choosing.price_per_kg).total, choosing.trips?.currency ?? "EUR")} (frais de service inclus). ${choosing.profiles?.full_name ?? "Ce GP"} est sélectionné et les autres propositions sont refusées.`}
          confirmLabel="Oui, choisir"
          onConfirm={choose}
          onCancel={() => setChoosing(null)}
        />
      )}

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

      {isSender && req.status === "pending" && req.trips && (
        <section className="card stack" role="status">
          <h2>En attente de la réponse du GP</h2>
          <span>
            Le GP a reçu votre demande. Réponse attendue avant le <strong>{responseDeadline(req.created_at).toLocaleString(loc(), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</strong> ({RESPONSE_HOURS} h).
            Passé ce délai, la demande est annulée automatiquement et vous pourrez choisir un autre GP.
          </span>
          <span className="muted">En attendant, vous pouvez discuter avec lui pour préciser votre colis ou convenir de la remise.</span>
          <Link href={`/messages/${id}`} className="btn"><MessageCircle size={18} aria-hidden="true" />&nbsp;Discuter avec le GP</Link>
        </section>
      )}
      {isSender && req.status === "cancelled" && req.mode !== "open" && history.some((h) => (h.note ?? "").includes("Sans réponse")) && (
        <section className="card stack" role="status">
          <h2>Le GP n&apos;a pas répondu</h2>
          <span>Votre demande a été annulée automatiquement au bout de {RESPONSE_HOURS} h. Rien n&apos;a été facturé. Vous pouvez la renvoyer à un autre GP.</span>
          <Link href="/trajets" className="btn">Choisir un autre GP</Link>
        </section>
      )}

      <section className="card stack">
        <h2>Livraison et destinataire</h2>
        {contacts?.pickup_address && contacts.recipient_phone && !editDetails ? (
          <div className="contact-grid">
            {handoverLabel(contacts.handover_mode) && <div className="row"><span className="muted">Préférence du client</span><span>{handoverLabel(contacts.handover_mode)}</span></div>}
            <div className="row"><span className="muted">Récupération</span><span>{[contacts.pickup_city, contacts.pickup_address].filter(Boolean).join(" — ")}{contacts.pickup_lat != null && contacts.pickup_lng != null && <> · <a className="inline-link" href={mapLink(Number(contacts.pickup_lat), Number(contacts.pickup_lng))} target="_blank" rel="noopener">voir sur la carte</a></>}</span></div>
            <div className="row"><span className="muted">Livraison</span><span>{[contacts.delivery_city, contacts.delivery_address].filter(Boolean).join(" — ")}{contacts.delivery_lat != null && contacts.delivery_lng != null && <> · <a className="inline-link" href={mapLink(Number(contacts.delivery_lat), Number(contacts.delivery_lng))} target="_blank" rel="noopener">voir sur la carte</a></>}</span></div>
            <div className="row"><span className="muted">Destinataire</span><span>{contacts.recipient_first_name} {contacts.recipient_last_name}</span></div>
            <div className="row"><span className="muted">Téléphone</span><a className="inline-link" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }} href={`tel:${contacts.recipient_phone}`}>{contacts.recipient_phone}</a></div>
            {contacts.recipient_note && <div className="row"><span className="muted">Précisions</span><span>{contacts.recipient_note}</span></div>}
            {isSender && ["accepted", "paid"].includes(req.status) && (
              <button className="btn secondary" onClick={() => setEditDetails(true)}>Modifier</button>
            )}
          </div>
        ) : isSender && ["accepted", "paid"].includes(req.status) && req.trip_id ? (
          <>
            <div className="notice">Le GP a accepté votre demande. Renseignez maintenant l&apos;adresse et le destinataire, puis convenez de la remise du colis avec lui.</div>
            <DeliveryDetailsForm
              requestId={id}
              fromCity={req.from_city}
              toCity={req.to_city}
              initial={contacts}
              onDone={() => { setEditDetails(false); setInfo({ type: "ok", text: "Informations enregistrées." }); load(); }}
              onCancel={editDetails ? () => setEditDetails(false) : undefined}
            />
          </>
        ) : (
          <span className="muted">
            {isOutsider
              ? "Les adresses et les coordonnées du destinataire sont visibles par le GP sélectionné."
              : isTraveler && req.status === "pending"
              ? "Les adresses et les coordonnées du destinataire sont visibles après votre acceptation."
              : isTraveler && ["accepted", "paid"].includes(req.status)
              ? "Le client n'a pas encore renseigné l'adresse et le destinataire. Vous serez prévenu dès que ce sera fait."
              : isSender && req.status === "pending"
              ? "Vous renseignerez l'adresse et le destinataire dès que le GP aura accepté votre demande."
              : "Ces informations ne sont plus affichées pour cette demande."}
          </span>
        )}
      </section>

      {(isSender || isTraveler) && req.trip_id && (["accepted", "paid"].includes(req.status) || agreement) && (
        <HandoverCard requestId={id} uid={uid} agreement={agreement} editable={["accepted", "paid"].includes(req.status)} otherName={otherName} onChange={load} />
      )}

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

      {isSender && req.trip_id && ["accepted", "paid", "picked_up", "handed_over", "in_transit", "arrived", "delivered", "closed"].includes(req.status) && (
        <>
          {pickupCode && ["accepted", "paid"].includes(req.status) && !(contacts?.pickup_address && contacts.recipient_phone) ? (
            <div className="notice">Renseignez d&apos;abord l&apos;adresse et le destinataire ci-dessus : votre QR code de remise au GP apparaîtra ensuite ici.</div>
          ) : pickupCode ? (
            <ClientCodeCard
              kind="p" requestId={id} code={pickupCode} title="Remise 1 : vous → le GP"
              done={!["accepted", "paid"].includes(req.status)}
              text="Quand vous remettez le colis au GP, montrez-lui ce QR code. Il le scanne (ou saisit le code) : c'est ce qui valide la prise en charge. Ne l'envoyez à personne à l'avance."
            />
          ) : null}
          {code && (
            <ClientCodeCard
              kind="d" requestId={id} code={code} title="Remise 2 : le GP → votre destinataire"
              done={["delivered", "closed"].includes(req.status)}
              text="Donnez ce QR code ou ce code au destinataire. Il le remet au GP à la réception pour confirmer la livraison. Ne le donnez jamais avant d'avoir reçu le colis."
              shareText={`SAMA-GP : voici le code à remettre au voyageur quand vous recevrez le colis ${req.from_city} → ${req.to_city}.`}
            />
          )}
        </>
      )}

      {isTraveler && ["accepted", "paid"].includes(req.status) && (
        <CodeEntry
          kind="p" requestId={id} busy={busy} onSubmit={confirmPickup}
          title="Remise 1 : prendre le colis en charge"
          label="Code donné par le client"
          submitLabel="Valider la prise en charge"
          help="Le client vous montre son QR code au moment de la remise. Le code est vérifié par le serveur ; après 5 essais incorrects, la saisie est bloquée 15 minutes."
        />
      )}

      {isTraveler && req.status === "arrived" && (
        <CodeEntry
          kind="d" requestId={id} busy={busy} onSubmit={confirm}
          title="Remise 2 : confirmer la livraison"
          label="Code donné par le destinataire"
          submitLabel="Confirmer"
          help="Le destinataire vous montre son QR code ou vous dicte le code. Le code est vérifié par le serveur ; après 5 essais incorrects, la saisie est bloquée 15 minutes."
        />
      )}

      {((["pending", "accepted", "paid"].includes(req.status) && (isSender || isTraveler)) || (isOpen && isSender)) && (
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

      {["delivered", "closed"].includes(req.status) && !reviewed && otherId && (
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

      {req.trips && (isSender || isTraveler) && (
      <section className="card stack">
        <h2>Messages et facture</h2>
        <div className="notice">Gardez vos échanges sur SAMA-GP. Ne donnez jamais un code de remise avant d'avoir remis ou reçu le colis.</div>
        <Link href={`/messages/${id}`} className="btn"><MessageCircle size={18} aria-hidden="true" />&nbsp;Ouvrir la discussion{msgs.length > 0 ? ` (${msgs.length})` : ""}</Link>
        {req.transport_price !== null && INVOICE_STATUSES.includes(req.status) && <InvoiceButton requestId={id} />}
      </section>
      )}

      {!isOutsider && myReports.length > 0 && (
        <section className="card stack">
          <h2>Mes signalements</h2>
          {myReports.map((r) => (
            <div key={r.id} className="stack" style={{ gap: 4 }}>
              <div className="row"><span className="muted">{dateFr(r.created_at)}</span><strong>{r.status === "open" ? "Transmis" : "Traité"}</strong></div>
              <span>{r.reason}</span>
              {r.resolution_note && <div className="notice"><strong>Réponse de l&apos;équipe :</strong> {r.resolution_note}</div>}
            </div>
          ))}
        </section>
      )}

      {isOutsider ? null : !showReport ? (
        <button className="btn secondary" style={{ color: "var(--alert)", borderColor: "var(--alert)" }} onClick={() => setShowReport(true)}>
          Signaler un problème
        </button>
      ) : (
        <form className="card stack" onSubmit={report}>
          <h2>Signaler un problème</h2>
          <label className="field">
            Type de problème
            <select value={reportCat} onChange={(e) => setReportCat(e.target.value)} required>
              <option value="">Choisir…</option>
              {REPORT_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">
            Que s'est-il passé ?
            <textarea value={reportReason} onChange={(e) => setReportReason(e.target.value)} required minLength={5} maxLength={900} />
          </label>
          <button className="btn danger">Envoyer le signalement</button>
        </form>
      )}
    </main>
  );
}
