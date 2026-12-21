"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import Avatar from "@/components/Avatar";
import { GP_KIND_LABEL, GP_STATUS_LABEL, GP_STATUS_ORDER, GpListItem, GpStatus, rpcAdmin } from "@/lib/admin";

// Liste des dossiers GP : tous les dossiers sont lus dans la base, filtrables par statut.
export default function GpList() {
  const [all, setAll] = useState<GpListItem[] | null>(null);
  const [filter, setFilter] = useState<GpStatus | "todo" | "all">("todo");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    rpcAdmin<GpListItem[]>("admin_gp_list").then(setAll).catch(() => setFailed(true));
  }, []);

  const count = (s: GpStatus) => all?.filter((g) => g.status === s).length ?? 0;
  const todo = all ? count("pending") + count("in_review") + count("needs_info") : 0;
  const rows = (all ?? []).filter((g) => (filter === "all" ? true : filter === "todo" ? ["pending", "in_review", "needs_info"].includes(g.status) : g.status === filter));

  return (
    <div className="stack">
      <h1>Validation des comptes GP</h1>
      {failed && <div className="error" role="alert">Impossible de charger les dossiers pour le moment.</div>}
      {!failed && !all && <span className="muted">Chargement…</span>}
      {all && (
        <>
          <div className="chips" role="group" aria-label="Filtrer par statut">
            <button className="chip" aria-pressed={filter === "todo"} onClick={() => setFilter("todo")}>À traiter ({todo})</button>
            {GP_STATUS_ORDER.map((s) => (
              <button key={s} className="chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>{GP_STATUS_LABEL[s]} ({count(s)})</button>
            ))}
            <button className="chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>Tous ({all.length})</button>
          </div>
          {rows.length === 0 && <div className="notice">Aucun dossier dans cette catégorie.</div>}
          {rows.map((g) => (
            <Link key={g.user_id} href={`/admin/gp/${g.user_id}`} className="card app-row">
              <Avatar path={g.avatar_path} external={g.avatar_url} size={48} name={g.full_name} />
              <span className="grow">
                <strong>{g.full_name}</strong>
                <span className="muted">{GP_KIND_LABEL[g.kind] ?? g.kind}{g.company_name ? ` · ${g.company_name}` : ""}{g.city ? ` · ${g.city}` : ""}</span>
                <span className="muted">Déposé le {new Date(g.submitted_at).toLocaleDateString("fr-FR")}</span>
                <span className="badge-soft">{GP_STATUS_LABEL[g.status]}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ))}
        </>
      )}
    </div>
  );
}
