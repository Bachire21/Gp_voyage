"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import Avatar from "@/components/Avatar";
import { rpcAdmin } from "@/lib/admin";
import { PageHead, Pill, Segmented, State, Table } from "@/components/admin/ui";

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
      <PageHead title="Utilisateurs" sub="Comptes clients, GP et administrateurs (lecture seule)" />
      <div className="ad-toolbar">
        <form className="ad-search" role="search" onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }}>
          <Search size={18} aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom ou e-mail" aria-label="Rechercher un utilisateur" maxLength={80} />
          <button type="submit">Chercher</button>
        </form>
        <Segmented label="Filtrer par type de compte" value={type} onChange={setType} options={FILTERS} />
      </div>
      <State failed={failed} loading={!failed && rows === null} empty={rows?.length === 0} failText="Impossible de charger les utilisateurs. Vérifiez que le script 014_admin_sections.sql a été exécuté." emptyText="Aucun utilisateur trouvé." />
      {rows && rows.length > 0 && (
        <>
          <span className="ad-count">{rows.length} compte{rows.length > 1 ? "s" : ""} (100 plus récents maximum)</span>
          <Table caption="Utilisateurs" head={["Utilisateur", "E-mail", "Type", "Vérification", "Inscrit le", ""]}>
            {rows.map((u) => (
              <tr key={u.id}>
                <td data-label="Utilisateur"><span className="ad-who"><Avatar path={u.avatar_path} external={u.avatar_url} size={36} name={u.full_name} /><strong>{u.full_name}</strong></span></td>
                <td data-label="E-mail" className="ad-mono">{u.email ?? "—"}</td>
                <td data-label="Type"><Pill tone={u.role === "admin" ? "bad" : u.account_type === "gp" ? "move" : "other"}>{kind(u)}</Pill></td>
                <td data-label="Vérification">{u.account_type === "gp" ? <Pill tone={u.verification === "approved" ? "done" : "wait"}>{u.verification === "approved" ? "Vérifié" : "Non vérifié"}</Pill> : "—"}</td>
                <td data-label="Inscrit le">{new Date(u.created_at).toLocaleDateString("fr-FR")}</td>
                <td className="ad-act">{u.account_type === "gp" && <Link href={`/admin/gp/${u.id}`} className="ad-link">Dossier <ChevronRight size={14} aria-hidden="true" /></Link>}</td>
              </tr>
            ))}
          </Table>
        </>
      )}
    </div>
  );
}
