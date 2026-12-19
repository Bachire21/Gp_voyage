"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";

type MessageRow = {
  id: string;
  request_id: string;
  author_id: string;
  body: string;
  created_at: string;
  shipment_requests: {
    sender_id: string;
    sender: { full_name: string } | null;
    trips: { from_city: string; to_city: string; traveler_id: string; profiles: { full_name: string } | null } | null;
  } | null;
};

type Conversation = { requestId: string; name: string; route: string; last: string; mine: boolean };

export default function Messages() {
  const router = useRouter();
  const [convos, setConvos] = useState<Conversation[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: s } = await supabase().auth.getSession();
      const uid = s.session?.user.id;
      if (!uid) {
        router.replace("/connexion");
        return;
      }
      const { data, error } = await supabase()
        .from("messages")
        .select(
          "id, request_id, author_id, body, created_at, shipment_requests(sender_id, sender:profiles!sender_id(full_name), trips(from_city, to_city, traveler_id, profiles(full_name)))"
        )
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) {
        setFailed(true);
        return;
      }
      const seen = new Set<string>();
      const list: Conversation[] = [];
      for (const m of (data as unknown as MessageRow[]) ?? []) {
        if (seen.has(m.request_id)) continue;
        const r = m.shipment_requests;
        const trip = r?.trips;
        const isSender = r?.sender_id === uid;
        const isTraveler = trip?.traveler_id === uid;
        if (!isSender && !isTraveler) continue; // un administrateur voit tout : on ne garde que ses propres échanges
        seen.add(m.request_id);
        list.push({
          requestId: m.request_id,
          name: (isSender ? trip?.profiles?.full_name : r?.sender?.full_name) ?? "Conversation",
          route: trip ? `${trip.from_city} → ${trip.to_city}` : "Colis",
          last: m.body,
          mine: m.author_id === uid,
        });
      }
      setConvos(list);
    })();
  }, [router]);

  return (
    <main className="stack">
      <h1>Messages</h1>
      {failed && <div className="error">Impossible de charger vos conversations pour le moment.</div>}
      {!failed && convos === null && <span className="muted">Chargement…</span>}
      {convos?.length === 0 && (
        <div className="notice">
          Aucune conversation pour le moment. Un échange s&apos;ouvre dès qu&apos;une demande de colis est envoyée à un voyageur.
        </div>
      )}
      {convos?.map((c) => (
        <Link key={c.requestId} href={`/mes-colis/${c.requestId}`} className="card convo">
          <span className="convo-main">
            <span className="convo-name">{c.name}</span>
            <span className="muted">{c.route}</span>
            <span className="convo-last">{c.mine ? "Vous : " : ""}{c.last}</span>
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </Link>
      ))}
    </main>
  );
}
