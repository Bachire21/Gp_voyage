"use client";

import { loc } from "@/lib/i18n";
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { supabase } from "@/lib/supabase";

type Client = { user_id: string; full_name: string; avatar_path: string | null; avatar_url: string | null; requests: number; delivered: number; last_at: string };

// Clients dont le GP a accepté au moins une demande : liste réelle calculée par le serveur.
export default function MesClients() {
  const [clients, setClients] = useState<Client[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    supabase().rpc("gp_clients").then(({ data, error }: { data: Client[] | null; error: unknown }) => {
      if (error) setFailed(true);
      else setClients(data ?? []);
    });
  }, []);

  return (
    <main className="stack">
      <h1>Mes clients</h1>
      {failed && <div className="error" role="alert">Impossible de charger vos clients pour le moment.</div>}
      {clients === null && !failed && <span className="muted">Chargement…</span>}
      {clients?.length === 0 && <div className="notice">Aucun client pour l&apos;instant. Un client apparaît ici dès que vous acceptez une de ses demandes.</div>}
      {clients?.map((c) => (
        <Link key={c.user_id} href="/missions" className="card app-row">
          <Avatar path={c.avatar_path} external={c.avatar_url} size={48} name={c.full_name} />
          <span className="grow">
            <strong>{c.full_name}</strong>
            <span className="muted">{c.requests} colis · {c.delivered} livré{c.delivered > 1 ? "s" : ""}</span>
            <span className="muted">Dernière demande : {new Date(c.last_at).toLocaleDateString(loc())}</span>
          </span>
        </Link>
      ))}
    </main>
  );
}
