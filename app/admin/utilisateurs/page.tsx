"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import Avatar from "@/components/Avatar";
import { rpcAdmin } from "@/lib/admin";

type U = { id: string; full_name: string; email: string | null; role: string; account_type: string; verification: string; avatar_path: string | null; avatar_url: string | null; created_at: string };
const FILTERS: [string, string][] = [["", "Tous"], ["client", "Clients"], ["gp", "GP"], ["admin", "Admins"]];

// Liste des comptes (lecture seule) : recherche par nom ou e-mail, filtre par type. Les droits sont vérifiés dans la base.
export default function Utilisateurs() {
  const [rows, setRows] = useState<U[] | null>(null);
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setRows(null);
    setFailed(false);
    rpcAdmin<U[]>("admin_users_list", { p_q: applied, p_type: type, p_limit: 100 }).then((r) => setRows(Array.isArray(r) ? r : [])).catch(() => setFailed(true));
  }, [applied, type]);
  useEffect(() => load(), [load]);

  const kind = (u: U) => (u.role === "admin" ? "Administrateur" : u.account_type === "gp" ? "GP" : "Client");

  return (
    <div className="stack">
      <h1>Utilisateurs</h1>
      <form className="hsearch" role="search" onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }}>
        <Search size={20} aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou e-mail" aria-label="Rechercher un utilisateur" maxLength={80} />
        <button type="submit">Chercher</button>
      </form>
      <div className="chips" role="group" aria-label="Filtrer par type de compte">
        {FILTERS.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={type === k} onClick={() => setType(k)}>{l}</button>)}
      </div>
      {failed && <div className="error" role="alert">Impossible de charger les utilisateurs. Vérifiez que le script 014_admin_sections.sql a été exécuté.</div>}
      {!failed && rows === null && <span className="muted">Chargement…</span>}
      {rows?.length === 0 && <div className="notice">Aucun utilisateur trouvé.</div>}
      {rows && rows.length > 0 && <span className="muted">{rows.length} compte{rows.length > 1 ? "s" : ""} (100 plus récents maximum)</span>}
      {rows?.map((u) => {
        const inner = (
          <>
            <Avatar path={u.avatar_path} external={u.avatar_url} size={48} name={u.full_name} />
            <span className="gp-row-main">
              <strong>{u.full_name}</strong>
              <span className="muted">{u.email ?? "—"}</span>
              <span className="muted">{kind(u)}{u.account_type === "gp" && u.verification === "approved" ? " · vérifié" : ""} · inscrit le {new Date(u.created_at).toLocaleDateString("fr-FR")}</span>
            </span>
            {u.account_type === "gp" && <ChevronRight size={18} aria-hidden="true" />}
          </>
        );
        return u.account_type === "gp" ? <Link key={u.id} href={`/admin/gp/${u.id}`} className="card gp-row">{inner}</Link> : <div key={u.id} className="card gp-row">{inner}</div>;
      })}
    </div>
  );
}
