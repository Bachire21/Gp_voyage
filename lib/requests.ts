import { supabase } from "@/lib/supabase";
import { compressImage } from "@/lib/image";

// Estimation affichée avant l'envoi. Le prix réellement enregistré est recalculé par le serveur.
export function estimate(weightKg: number, pricePerKg: number) {
  const transport = Math.round(weightKg * Number(pricePerKg) * 100) / 100;
  const fee = Math.round(transport * 0.1 * 100) / 100;
  return { transport, fee, total: transport + fee };
}

export const PARCEL_TYPES: [string, string][] = [
  ["vetements", "Vêtements"],
  ["alimentaire", "Alimentaire"],
  ["electronique", "Électronique"],
  ["cosmetique", "Cosmétiques"],
  ["documents", "Documents"],
  ["autre", "Autre"],
];
export const parcelTypeLabel = (k: string | null) => PARCEL_TYPES.find(([v]) => v === k)?.[1] ?? "—";

export type ParcelInput = {
  weight: number;
  description: string;
  declared: number;
  parcelType: string;
  quantity: number;
  dimensions: string;
  instructions: string;
  desiredDate: string;
  handoverMode: string; // gp_collects | meeting_point | airport
  pickupAddress: string;
  deliveryAddress: string;
  recipientFirst: string;
  recipientLast: string;
  recipientPhone: string; // déjà normalisé (+212… / +221…)
  recipientNote: string;
};

const detailsOf = (p: ParcelInput) => ({ parcel_type: p.parcelType, quantity: p.quantity, dimensions: p.dimensions, instructions: p.instructions, desired_date: p.desiredDate });
const contactOf = (p: ParcelInput) => ({
  handover_mode: p.handoverMode,
  pickup_address: p.pickupAddress,
  delivery_address: p.deliveryAddress,
  recipient_first_name: p.recipientFirst,
  recipient_last_name: p.recipientLast,
  recipient_phone: p.recipientPhone,
  recipient_note: p.recipientNote,
});

// Mode B : demande ouverte, sans GP choisi. Les GP compatibles proposent ensuite un tarif.
export async function createOpenRequest(from: string, to: string, p: ParcelInput): Promise<string> {
  const { data, error } = await supabase().rpc("create_open_request", {
    p_from: from, p_to: to, p_weight: p.weight, p_description: p.description, p_declared: p.declared,
    p_details: detailsOf(p), p_contact: contactOf(p),
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// Unique chemin de création d'une demande : toutes les règles sont revérifiées par le serveur.
export async function createRequest(tripId: string, p: ParcelInput): Promise<string> {
  const { data, error } = await supabase().rpc("create_request", {
    p_trip: tripId,
    p_weight: p.weight,
    p_description: p.description,
    p_declared: p.declared,
    p_details: detailsOf(p),
    p_contact: contactOf(p),
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// Envoie les photos dans le bucket privé puis les rattache à la demande. Retourne le nombre d'échecs.
export async function uploadPhotos(requestId: string, files: File[]): Promise<number> {
  let failed = 0;
  for (const f of files) {
    try {
      const blob = await compressImage(f, 1280);
      const path = `${requestId}/${crypto.randomUUID()}.jpg`;
      const up = await supabase().storage.from("parcel-photos").upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const { error } = await supabase().rpc("attach_photo", { p_request: requestId, p_path: path });
      if (error) throw error;
    } catch {
      failed++;
    }
  }
  return failed;
}

export const HANDOVER_MODES: { value: string; label: string; hint: string }[] = [
  { value: "gp_collects", label: "Le GP vient récupérer le colis", hint: "À votre adresse, à un moment convenu avec lui." },
  { value: "meeting_point", label: "Rendez-vous à un point convenu", hint: "Un lieu public choisi ensemble (café, gare, relais…)." },
  { value: "airport", label: "Je remets le colis à l'aéroport", hint: "Avant l'embarquement, à l'heure convenue avec le GP." },
];
export const handoverLabel = (v: string | null | undefined) => HANDOVER_MODES.find((m) => m.value === v)?.label ?? null;
