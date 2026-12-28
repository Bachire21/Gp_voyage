import { supabase } from "@/lib/supabase";
import { compressImage } from "@/lib/image";

export const MAX_TRIP_PHOTOS = 4;

export function tripPhotoUrl(path: string): string {
  return supabase().storage.from("trip-photos").getPublicUrl(path).data.publicUrl;
}

// Envoie les photos d'une annonce ; renvoie le nombre de photos qui n'ont pas pu être enregistrées.
export async function uploadTripPhotos(tripId: string, uid: string, files: File[]): Promise<number> {
  let failed = 0;
  for (const f of files) {
    try {
      const blob = await compressImage(f, 1280);
      const path = `${uid}/${crypto.randomUUID()}.jpg`;
      const up = await supabase().storage.from("trip-photos").upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const { error } = await supabase().rpc("attach_trip_photo", { p_trip: tripId, p_path: path });
      if (error) throw error;
    } catch {
      failed++;
    }
  }
  return failed;
}

export type TripRow = {
  id: string;
  from_city: string;
  to_city: string;
  flight_date: string;
  kg_left: number;
  price_per_kg: number;
  currency: string;
  doc_price?: number | null;
  trip_photos?: { path: string }[];
  profiles: { full_name: string; verification: string; rating_avg: number | null; deliveries_count: number } | null;
};

export type TripCriteria = { from: string; to: string; date?: string | null; kg?: number | null };

export const DIRECTIONS = [
  { value: "Dakar-Casablanca", label: "Dakar → Casablanca" },
  { value: "Casablanca-Dakar", label: "Casablanca → Dakar" },
];

// Unique moteur de recherche de voyageurs : utilisé par « Trouver un GP » et par « Envoyer un colis ».
export async function searchTrips({ from, to, date, kg }: TripCriteria): Promise<TripRow[]> {
  const { data, error } = await withPhotos((ph) => {
    let q = supabase()
      .from("trips")
      .select(`id, from_city, to_city, flight_date, kg_left, price_per_kg, currency${ph ? ", trip_photos(path)" : ""}, profiles!traveler_id(full_name, verification, rating_avg, deliveries_count)`)
      .eq("status", "open")
      .eq("from_city", from)
      .eq("to_city", to)
      .gte("flight_date", date || new Date().toISOString().slice(0, 10))
      .order("flight_date");
    if (kg) q = q.gte("kg_left", kg);
    return q;
  });
  if (error) throw new Error(error.message);
  return attachDocPrices((data as unknown as TripRow[]) ?? []);
}

// Un trajet ouvert précis (parcours « Envoyer un colis avec ce GP »).
export async function getTrip(id: string): Promise<TripRow | null> {
  const { data, error } = await withPhotos((ph) =>
    supabase()
      .from("trips")
      .select(`id, from_city, to_city, flight_date, kg_left, price_per_kg, currency${ph ? ", trip_photos(path)" : ""}, profiles!traveler_id(full_name, verification, rating_avg, deliveries_count)`)
      .eq("id", id)
      .eq("status", "open")
      .maybeSingle()
  );
  if (error) throw new Error(error.message);
  const row = (data as unknown as TripRow) ?? null;
  return row ? (await attachDocPrices([row]))[0] : null;
}

// Les photos d'annonces (script 010) peuvent ne pas être installées : on réessaie sans elles plutôt que de masquer les annonces.
export async function withPhotos(run: (photos: boolean) => PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  let r = await run(true);
  if (r.error) r = await run(false);
  return r;
}

// Tarif fixe « document administratif » (script 023) : lu à part, pour que tout continue de marcher si le script n'est pas encore installé.
export async function attachDocPrices(rows: TripRow[]): Promise<TripRow[]> {
  if (rows.length === 0) return rows;
  const { data, error } = await supabase().from("trips").select("id, doc_price").in("id", rows.map((r) => r.id));
  if (error || !data) return rows;
  const m = new Map((data as { id: string; doc_price: number | null }[]).map((d) => [d.id, d.doc_price]));
  return rows.map((r) => ({ ...r, doc_price: m.get(r.id) ?? null }));
}
