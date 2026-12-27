"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import Avatar from "@/components/Avatar";
import { PageHead, Pill, Segmented, State, Table } from "@/components/admin/ui";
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

  const tone = (st: GpStatus) => (st === "approved" ? "done" : st === "rejected" ? "bad" : st === "in_review" ? "move" : "wait") as "done" | "bad" | "move" | "wait";
  const opts: [string, string][] = [["todo", `À traiter (${todo})`], ...GP_STATUS_ORDER.map((st) => [st, `${GP_STATUS_LABEL[st]} (${count(st)})`] as [string, string]), ["all", `Tous (${all?.length ?? 0})`]];

  return (
    <div className="stack">
      <PageHead title="Validation des comptes GP" sub="Examinez les dossiers avant d'autoriser la publication d'annonces" />
      {failed && <div className="error" role="alert">Impossible de charger les dossiers pour le moment.</div>}
      {!failed && !all && <State loading failText="" emptyText="" />}
      {all && (
        <>
          <div className="ad-toolbar"><Segmented label="Filtrer par statut" value={filter} onChange={(v) => setFilter(v as GpStatus | "todo" | "all")} options={opts} /></div>
          {rows.length === 0 && <div className="ad-empty">Aucun dossier dans cette catégorie.</div>}
          {rows.length > 0 && (
            <Table caption="Dossiers GP" head={["Voyageur GP", "Type", "Ville", "Déposé le", "Statut", ""]}>
              {rows.map((g) => (
                <tr key={g.user_id}>
                  <td data-label="Voyageur GP"><span className="ad-who"><Avatar path={g.avatar_path} external={g.avatar_url} size={36} name={g.full_name} /><strong>{g.full_name}</strong></span></td>
                  <td data-label="Type">{GP_KIND_LABEL[g.kind] ?? g.kind}{g.company_name ? ` · ${g.company_name}` : ""}</td>
                  <td data-label="Ville">{g.city ?? "—"}</td>
                  <td data-label="Déposé le">{new Date(g.submitted_at).toLocaleDateString("fr-FR")}</td>
                  <td data-label="Statut"><Pill tone={tone(g.status)}>{GP_STATUS_LABEL[g.status]}</Pill></td>
                  <td className="ad-act"><Link href={`/admin/gp/${g.user_id}`} className="ad-link">Examiner <ChevronRight size={14} aria-hidden="true" /></Link></td>
                </tr>
              ))}
            </Table>
          )}
        </>
      )}
    </div>
  );
}
