import { supabase } from "@/lib/supabase";

// Étapes visibles du parcours d'un colis (la suite normale). Les statuts « refused », « cancelled » et « disputed » sont hors parcours.
export const STEPS: { key: string; label: string }[] = [
  { key: "pending", label: "Demande envoyée" },
  { key: "accepted", label: "Acceptée par le GP" },
  { key: "picked_up", label: "Colis récupéré" },
  { key: "in_transit", label: "En transport" },
  { key: "arrived", label: "Arrivé" },
  { key: "delivered", label: "Livré" },
];

// Statuts anciens ou équivalents ramenés sur une étape du parcours.
const EQUIV: Record<string, string> = { paid: "accepted", handed_over: "picked_up", closed: "delivered", awaiting_gp: "pending", proposals_received: "pending" };

export function stepIndex(status: string): number {
  return STEPS.findIndex((s) => s.key === (EQUIV[status] ?? status));
}

// Prochaine action du GP (le serveur revérifie toujours la transition).
// La prise en charge (picked_up) ne se déclare plus par un bouton : elle se valide avec le code / QR du client (confirm_pickup).
export function nextAction(status: string): { to: "in_transit" | "arrived"; label: string } | null {
  switch (EQUIV[status] ?? status) {
    case "picked_up": return { to: "in_transit", label: "Je pars avec le colis" };
    case "in_transit": return { to: "arrived", label: "Je suis arrivé à destination" };
    default: return null;
  }
}

export type HistoryRow = { id: string; from_status: string | null; to_status: string; note: string | null; created_at: string; changed_by: string | null };

export async function fetchHistory(requestId: string): Promise<HistoryRow[]> {
  const { data, error } = await supabase()
    .from("request_status_history")
    .select("id, from_status, to_status, note, created_at, changed_by")
    .eq("request_id", requestId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data as HistoryRow[]) ?? [];
}
