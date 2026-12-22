import { supabase } from "@/lib/supabase";

export const REPORT_REASONS = ["Contenu trompeur", "Prix abusif", "Objet interdit", "Comportement suspect", "Autre"] as const;

export async function fetchSavedIds(uid: string): Promise<Set<string>> {
  const { data } = await supabase().from("saved_trips").select("trip_id").eq("user_id", uid);
  return new Set(((data as { trip_id: string }[]) ?? []).map((r) => r.trip_id));
}

// Renvoie l'état réel après la réponse du serveur.
export async function setSaved(uid: string, tripId: string, saved: boolean): Promise<void> {
  const sb = supabase();
  const { error } = saved
    ? await sb.from("saved_trips").insert({ user_id: uid, trip_id: tripId })
    : await sb.from("saved_trips").delete().eq("user_id", uid).eq("trip_id", tripId);
  if (error && !(saved && error.code === "23505")) throw new Error(error.message);
}

export async function reportTrip(tripId: string, reason: string, details: string): Promise<void> {
  const { error } = await supabase().rpc("report_trip", { p_trip: tripId, p_reason: reason, p_details: details.trim() || null });
  if (error) throw new Error(error.message);
}

// Partage natif si disponible, sinon copie du lien. Renvoie ce qui a réellement été fait.
export async function shareTrip(tripId: string, title: string): Promise<"shared" | "copied" | "cancelled"> {
  const url = `${window.location.origin}/trajets/${tripId}`;
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  await navigator.clipboard.writeText(url);
  return "copied";
}
