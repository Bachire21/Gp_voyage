import { supabase } from "@/lib/supabase";

// Estimation affichée avant l'envoi. Le prix réellement enregistré est recalculé par le serveur.
export function estimate(weightKg: number, pricePerKg: number) {
  const transport = Math.round(weightKg * Number(pricePerKg) * 100) / 100;
  const fee = Math.round(transport * 0.1 * 100) / 100;
  return { transport, fee, total: transport + fee };
}

// Unique chemin de création d'une demande de colis (utilisé par la fiche d'un trajet et par « Envoyer un colis »).
export async function createRequest(tripId: string, weight: number, description: string, declared: number): Promise<string> {
  const { data, error } = await supabase().rpc("create_request", {
    p_trip: tripId,
    p_weight: weight,
    p_description: description,
    p_declared: declared,
  });
  if (error) throw new Error(error.message);
  return data as string;
}
