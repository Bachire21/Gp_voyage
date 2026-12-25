"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSlot } from "@/lib/useSlot";
import BrandMark from "@/components/BrandMark";
import { ClientLoginForm, GpLoginForm } from "@/components/LoginForms";

type Espace = "client" | "gp";

// Point d'entrée unique de l'application : un seul lien, deux espaces (Client / Voyageur GP).
// L'espace administration garde son adresse séparée et n'est pas proposé ici.
export default function Connexion() {
  const [espace, setEspace] = useState<Espace | null>(null);
  useEffect(() => {
    setEspace(new URLSearchParams(window.location.search).get("espace") === "gp" ? "gp" : "client");
  }, []);
  if (!espace) return <main className="muted">Chargement…</main>;
  return <Gate key={espace} espace={espace} />;
}

function Gate({ espace }: { espace: Espace }) {
  const ready = useSlot(espace === "gp" ? "gp" : "main");
  // Changer d'onglet = recharger avec la session de l'autre espace (sessions indépendantes).
  const go = (e: Espace) => { if (e !== espace) window.location.assign(e === "gp" ? "/connexion?espace=gp" : "/connexion"); };
  if (!ready) return <main className="muted">Chargement…</main>;
  return (
    <div className="gate">
      <header className="gate-hero bgphoto">
        <BrandMark size={64} />
        <div className="gate-brand">GP VOYAGE</div>
        <p className="gate-tag">Voyagez • Envoyez • Connectez-vous</p>
      </header>
      <main className="gate-body">
        <div className="card gate-card stack">
          <div className="seg" role="tablist" aria-label="Type de compte">
            <button type="button" role="tab" aria-selected={espace === "client"} className={espace === "client" ? "on" : ""} onClick={() => go("client")}>Client</button>
            <button type="button" role="tab" aria-selected={espace === "gp"} className={espace === "gp" ? "on" : ""} onClick={() => go("gp")}>Voyageur GP</button>
          </div>
          {espace === "gp" ? <GpLoginForm /> : <ClientLoginForm />}
        </div>
        <Link href={espace === "gp" ? "/inscription/gp" : "/inscription"} className="btn secondary">
          {espace === "gp" ? "Devenir Voyageur GP" : "Pas encore de compte ? Créer un compte"}
        </Link>
        <div className="gate-links">
          <Link href="/" className="text-link">Retour à l&apos;accueil</Link>
        </div>
      </main>
    </div>
  );
}
