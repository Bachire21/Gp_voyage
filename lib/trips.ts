import { supabase } from "@/lib/supabase";

export type TripRow = {
  id: string;
  from_city: string;
  to_city: string;
  flight_date: string;
  kg_left: number;
  price_per_kg: number;
  currency: string;
  profiles: { full_name: string; verification: string; rating_avg: number | null; deliveries_count: number } | null;
};

export type TripCriteria = { from: string; to: string; date?: string | null; kg?: number | null };

export const DIRECTIONS = [
  { value: "Dakar-Casablanca", label: "Dakar → Casablanca" },
  { value: "Casablanca-Dakar", label: "Casablanca → Dakar" },
];

// Unique moteur de recherche de voyageurs : utilisé par « Trouver un GP » et par « Envoyer un colis ».
export async function searchTrips({ from, to, date, kg }: TripCriteria): Promise<TripRow[]> {
  let q = supabase()
    .from("trips")
    .select("id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, profiles(full_name, verification, rating_avg, deliveries_count)")
    .eq("status", "open")
    .eq("from_city", from)
    .eq("to_city", to)
    .gte("flight_date", date || new Date().toISOString().slice(0, 10))
    .order("flight_date");
  if (kg) q = q.gte("kg_left", kg);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data as unknown as TripRow[]) ?? [];
}

// Un trajet ouvert précis (parcours « Envoyer un colis avec ce GP »).
export async function getTrip(id: string): Promise<TripRow | null> {
  const { data, error } = await supabase()
    .from("trips")
    .select("id, from_city, to_city, flight_date, kg_left, price_per_kg, currency, profiles(full_name, verification, rating_avg, deliveries_count)")
    .eq("id", id)
    .eq("status", "open")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as unknown as TripRow) ?? null;
}
