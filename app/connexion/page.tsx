"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSlot } from "@/lib/useSlot";
import Logo from "@/components/Logo";
import HeaderPrefs from "@/components/HeaderPrefs";
import GoogleButton from "@/components/GoogleButton";
import { ClientLoginForm, GpLoginForm } from "@/components/LoginForms";
import { tr } from "@/lib/i18n";

type Espace = "client" | "gp";

// Point d'entrée unique de l'application : un seul lien, deux espaces (Client / Voyageur GP).
// L'espace administration garde son adresse séparée et n'est pas proposé ici.
export default function Connexion() {
  const [espace, setEspace] = useState<Espace | null>(null);
  useEffect(() => {
    setEspace(new URLSearchParams(window.location.search).get("espace") === "gp" ? "gp" : "client");
  }, []);
  if (!espace) return <main className="muted">{tr("Chargement…")}</main>;
  return <Gate key={espace} espace={espace} />;
}

function Gate({ espace }: { espace: Espace }) {
  const ready = useSlot(espace === "gp" ? "gp" : "main");
  // Changer d'onglet = recharger avec la session de l'autre espace (sessions indépendantes).
  const go = (e: Espace) => { if (e !== espace) window.location.assign(e === "gp" ? "/connexion?espace=gp" : "/connexion"); };
  if (!ready) return <main className="muted">{tr("Chargement…")}</main>;
  return (
    <div className="gate gate-float">
      <div className="gate-topbar"><HeaderPrefs /></div>
      <main className="gate-body">
        <div className="card gate-card stack">
          <div className="gate-logo"><Logo size={52} /></div>
          <div className="seg" role="tablist" aria-label={tr("Type de compte")}>
            <button type="button" role="tab" aria-selected={espace === "client"} className={espace === "client" ? "on" : ""} onClick={() => go("client")}>{tr("Client")}</button>
            <button type="button" role="tab" aria-selected={espace === "gp"} className={espace === "gp" ? "on" : ""} onClick={() => go("gp")}>{tr("Voyageur GP")}</button>
          </div>
          {espace === "gp" ? <GpLoginForm /> : <ClientLoginForm />}
          <div className="or" role="separator"><span>{tr("ou")}</span></div>
          {espace === "client" && <GoogleButton />}
          <Link href={espace === "gp" ? "/inscription/gp" : "/inscription"} className="btn secondary">
            {espace === "gp" ? tr("Devenir Voyageur GP") : tr("Je crée mon compte")}
          </Link>
        </div>
        <div className="gate-links">
          <Link href="/" className="text-link">{tr("Retour à l'accueil")}</Link>
        </div>
      </main>
    </div>
  );
}
