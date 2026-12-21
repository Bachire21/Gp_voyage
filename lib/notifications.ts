import { supabase } from "@/lib/supabase";

export type NotifPrefs = { enabled: boolean; parcels: boolean; bookings: boolean };
export type Notif = { id: string; href: string; title: string; detail: string; actionable: boolean; at: string };

type Row = {
  id: string;
  request_id: string | null;
  category: "parcels" | "bookings" | "account";
  kind: string | null;
  title: string;
  detail: string | null;
  read_at: string | null;
  created_at: string;
};

const DEFAULT_PREFS: NotifPrefs = { enabled: true, parcels: true, bookings: true };

// Notifications réelles, écrites par le serveur à chaque événement (table `notifications`).
// `actionable` = non lue. Les préférences de l'utilisateur filtrent l'affichage par catégorie.
export async function fetchNotifs(uid: string): Promise<{ notifs: Notif[]; prefs: NotifPrefs }> {
  const sb = supabase();
  const [{ data: rows, error }, { data: pp }] = await Promise.all([
    sb
      .from("notifications")
      .select("id, request_id, kind, category, title, detail, read_at, created_at")
      .eq("user_id", uid)
      .order("created_at", { ascending: false })
      .limit(40),
    sb.from("profile_private").select("notif_enabled, notif_parcels, notif_bookings").eq("user_id", uid).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);
  const prefs: NotifPrefs = pp
    ? { enabled: pp.notif_enabled, parcels: pp.notif_parcels, bookings: pp.notif_bookings }
    : DEFAULT_PREFS;

  const notifs = ((rows as Row[]) ?? [])
    .filter((r) => r.category === "account" || prefs[r.category])
    .map((r) => ({
      id: r.id,
      href: r.request_id ? `/mes-colis/${r.request_id}` : r.kind === "gp_application" ? "/admin/gp" : r.kind === "gp_decision" ? "/dossier-gp" : "/notifications",
      title: r.title,
      detail: r.detail ?? "",
      actionable: r.read_at === null,
      at: r.created_at,
    }));
  return { notifs: notifs.slice(0, 30), prefs };
}

// Marque comme lues (seule la colonne read_at est modifiable par l'utilisateur).
export async function markRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await supabase().from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids).is("read_at", null);
}
