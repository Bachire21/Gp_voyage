"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

// Barre verte de titre des écrans de l'espace client (Recherche, Mes colis, Messages, Mon profil…).
export default function PageBar({ title, Icon, back, right }: { title: string; Icon?: typeof ChevronLeft; back?: string; right?: ReactNode }) {
  return (
    <header className="page-bar">
      <div className="page-bar-side">
        {back && <Link href={back} className="icon-btn" aria-label="Retour"><ChevronLeft size={24} aria-hidden="true" /></Link>}
      </div>
      <h1>{Icon && <Icon size={22} aria-hidden="true" />} {title}</h1>
      <div className="page-bar-side right">{right}</div>
    </header>
  );
}
