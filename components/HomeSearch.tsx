"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { tr } from "@/lib/i18n";

// Barre de recherche de l'accueil : ouvre la page Recherche filtrée par nom de GP.
export default function HomeSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      className="hsearch"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        router.push(v ? `/trajets?q=${encodeURIComponent(v)}` : "/trajets");
      }}
    >
      <Search size={20} aria-hidden="true" />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("Rechercher un GP…")} aria-label={tr("Rechercher un GP par nom")} maxLength={60} />
      <button type="submit">{tr("Chercher")}</button>
    </form>
  );
}
