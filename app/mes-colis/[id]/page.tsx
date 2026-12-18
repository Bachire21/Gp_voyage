"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { STATUS_LABEL, dateFr, money } from "@/lib/format";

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
  trips: { from_city: string; to_city: string; flight_date: string; traveler_id: string; profiles: { full_name: string } | null };
};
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
      .select("id, status, weight_kg, description, declared_value_eur, transport_price, service_fee, currency, sender_id, trips(from_city, to_city, flight_date, traveler_id, profiles(full_name))")
      .eq("id", id)
      .single();
    setReq(data as unknown as Req);
    const { data: c } = await supabase().from("delivery_codes").select("code").eq("request_id", id).maybeSingle();
    setCode(c?.code ?? null);
    const { data: m } = await supabase().from("messages").select("id, author_id, body, created_at").eq("request_id", id).order("created_at");
    setMsgs((m as Msg[]) ?? []);
    const { data: r } = await supabase().from("reviews").select("id").eq("request_id", id).eq("author_id", u.user.id);
    setReviewed((r?.length ?? 0) > 0);
  }, [id, router]);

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
    const { error } = await supabase().rpc("confirm_delivery", { p_request: id, p_code: codeInput });
    if (error) setInfo({ type: "error", text: error.message });
    else {
      setInfo({ type: "ok", text: "Livraison confirmée. Merci !" });
      load();
    }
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
    const { error } = await supabase().from("reports").insert({ request_id: id, author_id: uid, reason: reportReason });
    if (error) setInfo({ type: "error", text: error.message });
    else {
      setInfo({ type: "ok", text: "Signalement envoyé. L'équipe GP l'examine sous 24 heures." });
      setShowReport(false);
    }
  }

  return (
    <main className="stack">
      <Link href="/mes-colis" className="muted">← Mes colis</Link>
      <h1>{req.trips.from_city} → {req.trips.to_city}</h1>

      <section className="card stack">
        <div className="row"><span className="muted">Statut</span><strong>{STATUS_LABEL[req.status] ?? req.status}</strong></div>
        <div className="row"><span className="muted">Vol</span><span>{dateFr(req.trips.flight_date)}</span></div>
        <div className="row"><span className="muted">Colis</span><span>{req.weight_kg} kg · {req.description}</span></div>
        <div className="row"><span className="muted">Total</span><span className="price">{money(total, req.currency)}</span></div>
      </section>

      {info && <div className={info.type}>{info.text}</div>}

      {isTraveler && req.status === "pending" && (
        <div className="card stack">
          <h2>Cette demande vous concerne</h2>
          <span className="muted">Vous pouvez ouvrir et contrôler le colis à la remise. Refusez tout objet interdit.</span>
          <button className="btn" onClick={() => respond(true)}>Accepter</button>
          <button className="btn secondary" onClick={() => respond(false)}>Refuser</button>
        </div>
      )}

      {!isTraveler && code && ["accepted", "paid", "handed_over"].includes(req.status) && (
        <div className="card stack">
          <h2>Code de livraison</h2>
          <div className="code" aria-label={`Code ${code.split("").join(" ")}`}>{code}</div>
          <span className="muted">Donnez ce code au destinataire. Il le remet au voyageur à la réception pour confirmer la livraison. Ne le donnez jamais avant d'avoir reçu votre colis.</span>
        </div>
      )}

      {isTraveler && ["accepted", "paid", "handed_over"].includes(req.status) && (
        <div className="card stack">
          <h2>Confirmer la livraison</h2>
          <label className="field">
            Code donné par le destinataire
            <input inputMode="numeric" maxLength={4} value={codeInput} onChange={(e) => setCodeInput(e.target.value)} />
          </label>
          <button className="btn" onClick={confirm} disabled={codeInput.length !== 4}>Confirmer</button>
        </div>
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
