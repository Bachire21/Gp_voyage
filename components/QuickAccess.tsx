"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, Search } from "lucide-react";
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
      <Link href="/trajets" className="qa-card primary">
        <span className="qa-icon" aria-hidden="true"><Search size={24} /></span>
        <span>
          <span className="qa-title">Trouver un GP</span>
          <span className="qa-sub">Rechercher un voyageur</span>
        </span>
      </Link>
      <button type="button" className="qa-card" onClick={sendParcel}>
        <span className="qa-icon" aria-hidden="true"><Package size={24} /></span>
        <span>
          <span className="qa-title">Envoyer un colis</span>
          <span className="qa-sub">Faire une demande d&apos;expédition</span>
        </span>
      </button>
    </section>
  );
}
