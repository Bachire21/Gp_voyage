"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Package, Search } from "lucide-react";
import { useAuthGate } from "@/components/AuthGate";

export default function QuickAccess() {
  const router = useRouter();
  const { guard } = useAuthGate();

  async function sendParcel() {
    if (await guard("Connectez-vous ou créez un compte pour envoyer un colis.")) {
      router.push("/trajets?mode=envoi");
    }
  }

  return (
    <section className="qa-grid" aria-label="Accès rapides">
      <Link href="/trajets" className="qa-card">
        <span className="qa-top">
          <span className="qa-icon" aria-hidden="true"><Search size={22} /></span>
          <span className="qa-title">Trouver un GP</span>
          <ChevronRight size={18} className="qa-chev" aria-hidden="true" />
        </span>
        <span className="qa-sub">Rechercher un voyageur</span>
      </Link>
      <button type="button" className="qa-card" onClick={sendParcel}>
        <span className="qa-top">
          <span className="qa-icon" aria-hidden="true"><Package size={22} /></span>
          <span className="qa-title">Envoyer un colis</span>
          <ChevronRight size={18} className="qa-chev" aria-hidden="true" />
        </span>
        <span className="qa-sub">Faire une demande d&apos;expédition</span>
      </button>
    </section>
  );
}
