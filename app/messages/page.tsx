"use client";

import EmptyState from "@/components/EmptyState";
import { tr } from "@/lib/i18n";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle, SquarePen } from "lucide-react";
import PageBar from "@/components/PageBar";
import Avatar from "@/components/Avatar";
import { supabase } from "@/lib/supabase";

type Who = { full_name: string; avatar_path: string | null; avatar_url: string | null };
type MessageRow = {
  id: string;
  request_id: string;
  author_id: string;
  body: string;
  created_at: string;
  shipment_requests: {
    sender_id: string;
    sender: Who | null;
    trips: { from_city: string; to_city: string; traveler_id: string; profiles: Who | null } | null;
  } | null;
};

type Conversation = { requestId: string; who: Who | null; name: string; route: string; last: string; mine: boolean; at: string; unread: number };

function when(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff <= 0) return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (diff === 1) return "Hier";
  if (diff < 7) return d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export default function Messages() {
  const router = useRouter();
  const [convos, setConvos] = useState<Conversation[] | null>(null);
  const [failed, setFailed] = useState<string | false>(false);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase().auth.getSession();
      const uid = s.session?.user.id;
      if (!uid) {
        router.replace("/connexion");
        return;
      }
      const load = (cols: string) =>
        supabase().from("messages").select(`id, request_id, author_id, body, created_at, shipment_requests(sender_id, sender:profiles!sender_id(${cols}), trips(from_city, to_city, traveler_id, profiles!traveler_id(${cols})))`).order("created_at", { ascending: false }).limit(200);
      let [res, un] = await Promise.all([load("full_name, avatar_path, avatar_url"), supabase().rpc("unread_by_request")]);
      if (res.error) res = await load("full_name"); // sans photos si une colonne n'est pas disponible
      if (res.error) {
        setFailed(res.error.message);
        return;
      }
      // Si la fonction 013 n'est pas installée, on affiche la liste sans pastilles (jamais de faux chiffres).
      const unread = new Map<string, number>();
      if (!un.error) for (const u of (un.data as { request_id: string; n: number }[]) ?? []) unread.set(u.request_id, u.n);
      const seen = new Set<string>();
      const list: Conversation[] = [];
      for (const m of (res.data as unknown as MessageRow[]) ?? []) {
        if (seen.has(m.request_id)) continue;
        const r = m.shipment_requests;
        const trip = r?.trips;
        const isSender = r?.sender_id === uid;
        const isTraveler = trip?.traveler_id === uid;
        if (!isSender && !isTraveler) continue; // un administrateur voit tout : on ne garde que ses propres échanges
        seen.add(m.request_id);
        const who = (isSender ? trip?.profiles : r?.sender) ?? null;
        list.push({
          requestId: m.request_id,
          who,
          name: who?.full_name ?? "Conversation",
          route: trip ? `${trip.from_city} → ${trip.to_city}` : "Colis",
          last: m.body,
          mine: m.author_id === uid,
          at: m.created_at,
          unread: unread.get(m.request_id) ?? 0,
        });
      }
      setConvos(list);
    })();
  }, [router]);

  return (
    <>
      <PageBar title="Messages" Icon={MessageCircle} right={<Link href="/trajets" className="icon-btn" aria-label="Trouver un GP pour démarrer une conversation"><SquarePen size={21} aria-hidden="true" /></Link>} />
      <main className="stack">
        {failed && <div className="error" role="alert">Impossible de charger vos conversations pour le moment. ({failed})</div>}
        {!failed && convos === null && <span className="muted">Chargement…</span>}
        {convos?.length === 0 && (
          <EmptyState Icon={MessageCircle} title={tr("Aucune conversation pour le moment")} text={tr("Un échange s'ouvre dès qu'une demande de colis est envoyée à un voyageur.")} href="/trajets" action={tr("Trouver un GP")} />
        )}
        {convos && convos.length > 0 && (
          <ul className="convo-list">
            {convos.map((c) => (
              <li key={c.requestId}>
                <Link href={`/messages/${c.requestId}`} className="convo-row">
                  <Avatar path={c.who?.avatar_path} external={c.who?.avatar_url} size={56} name={c.name} />
                  <span className="convo-main">
                    <span className="convo-top"><span className="convo-name">{c.name}</span><time className="muted" dateTime={c.at}>{when(c.at)}</time></span>
                    <span className="convo-bot">
                      <span className="convo-last">{c.mine ? "Vous : " : ""}{c.last}</span>
                      {c.unread > 0 && <span className="unread" aria-label={`${c.unread} message${c.unread > 1 ? "s" : ""} non lu${c.unread > 1 ? "s" : ""}`}>{c.unread > 9 ? "9+" : c.unread}</span>}
                    </span>
                    <span className="muted convo-route">{c.route}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
