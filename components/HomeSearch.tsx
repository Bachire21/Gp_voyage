"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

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
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un GP…" aria-label="Rechercher un GP par nom" maxLength={60} />
      <button type="submit">Chercher</button>
    </form>
  );
}
