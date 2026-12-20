import { supabase } from "@/lib/supabase";

export type NotifPrefs = { enabled: boolean; parcels: boolean; bookings: boolean };
export type Notif = { id: string; href: string; title: string; detail: string; actionable: boolean };

type RequestRow = {
  id: string;
  status: string;
  weight_kg: number;
  sender_id: string;
  trips: { from_city: string; to_city: string; traveler_id: string } | null;
};

const DEFAULT_PREFS: NotifPrefs = { enabled: true, parcels: true, bookings: true };

const SENDER_TEXT: Record<string, { text: string; kind: "parcels" | "bookings" }> = {
  accepted: { text: "Votre demande a été acceptée", kind: "bookings" },
  refused: { text: "Votre demande a été refusée", kind: "parcels" },
  delivered: { text: "Votre colis a été livré", kind: "parcels" },
};

// Les notifications sont calculées à partir des demandes de colis réelles (pas de table dédiée).
export async function fetchNotifs(uid: string): Promise<{ notifs: Notif[]; prefs: NotifPrefs }> {
  const sb = supabase();
  const [{ data: rows, error }, { data: pp }] = await Promise.all([
    sb
      .from("shipment_requests")
      .select("id, status, weight_kg, sender_id, trips(from_city, to_city, traveler_id)")
      .order("created_at", { ascending: false })
      .limit(30),
    sb.from("profile_private").select("notif_enabled, notif_parcels, notif_bookings").eq("user_id", uid).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  const prefs: NotifPrefs = pp
    ? { enabled: pp.notif_enabled, parcels: pp.notif_parcels, bookings: pp.notif_bookings }
    : DEFAULT_PREFS;

  const out: Notif[] = [];
  for (const r of (rows as unknown as RequestRow[]) ?? []) {
    const route = r.trips ? `${r.trips.from_city} → ${r.trips.to_city}` : "Colis";
    const detail = `${route} · ${r.weight_kg} kg`;
    if (r.trips?.traveler_id === uid && r.status === "pending") {
      if (prefs.parcels) out.push({ id: r.id, href: `/mes-colis/${r.id}`, title: "Nouvelle demande à traiter", detail, actionable: true });
    } else if (r.sender_id === uid && SENDER_TEXT[r.status]) {
      const s = SENDER_TEXT[r.status];
      if (prefs[s.kind]) out.push({ id: r.id, href: `/mes-colis/${r.id}`, title: s.text, detail, actionable: false });
    }
  }
  return { notifs: out.slice(0, 20), prefs };
}
