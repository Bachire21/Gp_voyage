import { createBrowserClient } from "@supabase/ssr";

// Sessions indépendantes par onglet : chaque espace a sa propre session (cookie distinct),
// ce qui permet d'ouvrir un compte Client dans un onglet et un compte GP dans un autre.
export type Slot = "main" | "gp" | "admin";
const SLOT_KEY = "gpv-slot";
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://localhost:54321";

// Espace de cet onglet : imposé par l'adresse pour /gp et /admin, sinon mémorisé pour l'onglet.
export function currentSlot(): Slot {
  if (typeof window === "undefined") return "main";
  const p = window.location.pathname;
  let slot: Slot | null = null;
  if (p === "/admin" || p.startsWith("/admin/")) slot = "admin";
  else if (p === "/gp" || p.startsWith("/gp/")) slot = "gp";
  try {
    if (slot) sessionStorage.setItem(SLOT_KEY, slot);
    else {
      const s = sessionStorage.getItem(SLOT_KEY);
      slot = s === "gp" || s === "admin" ? s : "main";
    }
  } catch {
    slot = slot ?? "main";
  }
  return slot;
}

export function setSlot(slot: Slot) {
  try { sessionStorage.setItem(SLOT_KEY, slot); } catch { /* ignoré */ }
}

let client: ReturnType<typeof createBrowserClient> | null = null;
let clientSlot: Slot | null = null;

export function supabase() {
  const slot = currentSlot();
  if (!client || clientSlot !== slot) {
    const ref = (() => { try { return new URL(URL_).hostname.split(".")[0]; } catch { return "app"; } })();
    client = createBrowserClient(URL_, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "anon-key-manquante", {
      cookieOptions: slot === "main" ? undefined : { name: `sb-${ref}-${slot}-auth-token` },
    });
    clientSlot = slot;
  }
  return client;
}
