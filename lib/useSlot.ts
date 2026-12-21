"use client";

import { useEffect, useState } from "react";
import { Slot, currentSlot, setSlot } from "@/lib/supabase";

// Fixe l'espace de l'onglet (client, GP…) pour les pages de connexion/inscription.
// Si l'onglet était dans un autre espace, la page est rechargée une fois ; `ready` reste faux pendant ce temps.
export function useSlot(wanted: Slot): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (currentSlot() !== wanted) {
      setSlot(wanted);
      window.location.reload();
      return;
    }
    setReady(true);
  }, [wanted]);
  return ready;
}
