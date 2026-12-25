"use client";

import { useEffect } from "react";

// Ancienne adresse : l'application n'a plus qu'une seule page de connexion.
export default function GpConnexion() {
  useEffect(() => { window.location.replace("/connexion?espace=gp"); }, []);
  return <main className="muted">Redirection…</main>;
}
