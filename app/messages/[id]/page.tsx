"use client";

import { loc } from "@/lib/i18n";
import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, ChevronLeft, Clock, FileDown, MessageCircle, Package, Phone, Send } from "lucide-react";
import Avatar from "@/components/Avatar";
import { useAuthGate } from "@/components/AuthGate";
import { INVOICE_STATUSES, downloadInvoice } from "@/lib/invoice";
import { supabase } from "@/lib/supabase";

type Who = { full_name: string; avatar_path: string | null; avatar_url: string | null };
type Req = {
  id: string;
  status: string;
  sender_id: string;
  from_city: string;
  to_city: string;
  transport_price: number | null;
  sender: Who | null;
  trips: { traveler_id: string; profiles: Who | null } | null;
};
type Msg = { id: string; author_id: string; body: string; created_at: string; state?: "sending" | "failed" };

const time = (iso: string) => new Date(iso).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" });
function dayLabel(iso: string): string {
  const d = new Date(iso);
  const n = new Date();
  const k = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((k(n) - k(d)) / 86400000);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Hier";
  return d.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" });
}

// Conversation d'une demande de colis, façon messagerie : bulles, heures, séparateurs de jours, envoi confirmé par le serveur.
export default function Chat({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { user, ready } = useAuthGate();
  const uid = user?.id;
  const [req, setReq] = useState<Req | null>(null);
  const [msgs, setMsgs] = useState<Msg[] | null>(null);
  const [pending, setPending] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [invoiceErr, setInvoiceErr] = useState<string | null>(null);
  const [invoiceBusy, setInvoiceBusy] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const loadMsgs = useCallback(async () => {
    const { data, error } = await supabase().from("messages").select("id, author_id, body, created_at").eq("request_id", id).order("created_at");
    if (error) {
      setError("Impossible de charger les messages pour le moment.");
      return;
    }
    setError(null);
    const list = (data as Msg[]) ?? [];
    setMsgs(list);
    if (list.length > 0) supabase().rpc("mark_conversation_read", { p_request: id }).then(() => {});
  }, [id]);

  useEffect(() => {
    if (!ready) return;
    if (!uid) {
      router.replace("/connexion");
      return;
    }
    (async () => {
      const { data, error } = await supabase()
        .from("shipment_requests")
        .select("id, status, sender_id, from_city, to_city, transport_price, sender:profiles!sender_id(full_name, avatar_path, avatar_url), trips(traveler_id, profiles!traveler_id(full_name, avatar_path, avatar_url))")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) setError("Conversation introuvable.");
      else {
        setReq(data as unknown as Req);
        // Numéro de l'autre partie : fourni par le serveur seulement une fois la demande acceptée.
        supabase().rpc("counterpart_phone", { p_request: id }).then((r: { error: unknown; data: unknown }) => setPhone(!r.error && typeof r.data === "string" ? r.data : null), () => setPhone(null));
      }
    })();
    loadMsgs();
    // Pas de temps réel activé : actualisation toutes les 5 secondes tant que l'écran est visible.
    const t = setInterval(() => {
      if (document.visibilityState === "visible") loadMsgs();
    }, 5000);
    return () => clearInterval(t);
  }, [ready, uid, id, router, loadMsgs]);

  const all = [...(msgs ?? []), ...pending];
  useEffect(() => {
    if (stick.current) endRef.current?.scrollIntoView({ block: "end" });
  }, [all.length]);

  const isSender = req?.sender_id === uid;
  const isTraveler = req?.trips?.traveler_id === uid;
  const participant = isSender || isTraveler;
  const other = req ? (isSender ? req.trips?.profiles : req.sender) : null;
  const canInvoice = !!req && participant && req.transport_price !== null && INVOICE_STATUSES.includes(req.status);

  async function send(body: string, retryId?: string) {
    if (!uid || !body.trim()) return;
    const tmp: Msg = { id: retryId ?? `tmp-${Date.now()}`, author_id: uid, body: body.trim(), created_at: new Date().toISOString(), state: "sending" };
    setPending((p) => [...p.filter((x) => x.id !== tmp.id), tmp]);
    stick.current = true;
    const { error } = await supabase().from("messages").insert({ request_id: id, author_id: uid, body: tmp.body });
    if (error) {
      setPending((p) => p.map((x) => (x.id === tmp.id ? { ...x, state: "failed" } : x)));
      return;
    }
    // Envoi confirmé par le serveur : la bulle « en cours » est remplacée par le vrai message.
    await loadMsgs();
    setPending((p) => p.filter((x) => x.id !== tmp.id));
  }

  async function invoice() {
    setInvoiceBusy(true);
    setInvoiceErr(null);
    try {
      await downloadInvoice(id);
    } catch (e) {
      setInvoiceErr((e as Error).message);
    } finally {
      setInvoiceBusy(false);
    }
  }

  let lastDay = "";
  return (
    <div className="chat">
      <header className="chat-bar">
        <Link href="/messages" className="icon-btn" aria-label="Retour aux messages"><ChevronLeft size={26} aria-hidden="true" /></Link>
        <Avatar path={other?.avatar_path} external={other?.avatar_url} size={40} name={other?.full_name} />
        <span className="chat-title">
          <strong>{other?.full_name ?? "Conversation"}</strong>
          <small>{req ? `${req.from_city} → ${req.to_city}` : ""}</small>
        </span>
        {phone && (
          <>
            <a className="icon-btn" href={`tel:${phone}`} aria-label={`Appeler ${other?.full_name ?? ""}`.trim()} title="Appeler"><Phone size={22} aria-hidden="true" /></a>
            <a className="icon-btn" href={`https://wa.me/${phone.replace(/\D/g, "")}`} target="_blank" rel="noopener" aria-label="Appeler ou écrire sur WhatsApp" title="WhatsApp"><MessageCircle size={22} aria-hidden="true" /></a>
          </>
        )}
        {canInvoice && (
          <button type="button" className="icon-btn" onClick={invoice} disabled={invoiceBusy} aria-label="Télécharger la facture en PDF" title="Télécharger la facture en PDF">
            <FileDown size={22} aria-hidden="true" />
          </button>
        )}
        <Link href={`/mes-colis/${id}`} className="icon-btn" aria-label="Voir le colis"><Package size={22} aria-hidden="true" /></Link>
      </header>

      {invoiceErr && <div className="error chat-alert" role="alert">{invoiceErr}</div>}
      {error && <div className="error chat-alert" role="alert">{error}</div>}

      <div
        className="chat-list"
        role="log"
        aria-label="Conversation"
        ref={listRef}
        onScroll={() => {
          const el = listRef.current;
          if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        <div className="chat-note">Gardez vos échanges sur SAMA-GP. Ne donnez jamais un code de remise avant d'avoir remis ou reçu le colis.</div>
        {msgs === null && !error && <span className="muted chat-center">Chargement…</span>}
        {msgs?.length === 0 && pending.length === 0 && <span className="muted chat-center">Aucun message. Écrivez le premier !</span>}
        {all.map((m) => {
          const d = dayLabel(m.created_at);
          const sep = d !== lastDay;
          lastDay = d;
          const mine = m.author_id === uid;
          return (
            <div key={m.id} className="chat-row">
              {sep && <div className="chat-day"><span>{d}</span></div>}
              <div className={`bubble ${mine ? "me" : "them"}${m.state === "failed" ? " failed" : ""}`}>
                <span className="b-text">{m.body}</span>
                <span className="b-meta">
                  {time(m.created_at)}
                  {mine && (m.state === "sending" ? <Clock size={13} aria-label="Envoi en cours" /> : m.state === "failed" ? <AlertCircle size={13} aria-label="Échec" /> : <Check size={14} aria-label="Envoyé" />)}
                </span>
              </div>
              {m.state === "failed" && <button type="button" className="chat-retry" onClick={() => send(m.body, m.id)}>Échec de l&apos;envoi — réessayer</button>}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {participant ? (
        <form
          className="chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            const v = text;
            setText("");
            send(v);
          }}
        >
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Écrire un message" aria-label="Votre message" maxLength={2000} autoComplete="off" />
          <button type="submit" className="chat-send" aria-label="Envoyer" disabled={!text.trim()}><Send size={20} aria-hidden="true" /></button>
        </form>
      ) : (
        req && <div className="chat-input muted">Lecture seule : vous ne participez pas à cette conversation.</div>
      )}
    </div>
  );
}
