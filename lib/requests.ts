import { supabase } from "@/lib/supabase";
import { compressImage } from "@/lib/image";

// Estimation affichée avant l'envoi. Le prix réellement enregistré est recalculé par le serveur.
export function estimate(weightKg: number, pricePerKg: number) {
  const transport = Math.round(weightKg * Number(pricePerKg) * 100) / 100;
  const fee = Math.round(transport * 0.1 * 100) / 100;
  return { transport, fee, total: transport + fee };
}

// Document administratif : tarif fixe par document (jamais au kilo). Poids retenu : 0,1 kg par document.
export const DOC_KG = 0.1;
export const docWeight = (qty: number) => Math.round(Math.max(1, qty) * DOC_KG * 10) / 10;
export function estimateFlat(qty: number, unitPrice: number) {
  const transport = Math.round(Math.max(1, qty) * Number(unitPrice) * 100) / 100;
  const fee = Math.round(transport * 0.1 * 100) / 100;
  return { transport, fee, total: transport + fee };
}
// Estimation d'une demande : par document pour les documents administratifs, au kilo sinon.
export function estimateReq(r: { parcel_type: string | null; quantity: number | null; weight_kg: number }, unit: number) {
  return r.parcel_type === "documents" ? estimateFlat(r.quantity ?? 1, unit) : estimate(r.weight_kg, unit);
}

// Taille affichée d'un colis : « 3 documents » pour les documents administratifs, « 5 kg » sinon.
export function sizeLabel(r: { parcel_type?: string | null; quantity?: number | null; weight_kg: number | string }) {
  if (r.parcel_type === "documents") {
    const q = Number(r.quantity ?? 1);
    return `${q} document${q > 1 ? "s" : ""}`;
  }
  return `${Number(r.weight_kg)} kg`;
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
};

// Informations de livraison, renseignées APRÈS l'acceptation du GP (complete_request_details).
export type DeliveryDetails = {
  handoverMode: string; // préférence : gp_collects | meeting_point | airport (facultatif)
  pickupCity: string; // n'importe quelle ville du pays de départ
  pickupAddress: string;
  deliveryCity: string; // n'importe quelle ville du pays d'arrivée
  deliveryAddress: string;
  recipientFirst: string;
  recipientLast: string;
  recipientPhone: string; // déjà normalisé (+212… / +221…)
  recipientNote: string;
  pickupCoords?: { lat: number; lng: number } | null; // position sur la carte (facultative)
  deliveryCoords?: { lat: number; lng: number } | null;
};

const detailsOf = (p: ParcelInput) => ({ parcel_type: p.parcelType, quantity: p.quantity, dimensions: p.dimensions, instructions: p.instructions, desired_date: p.desiredDate });
// La demande de départ ne contient plus de coordonnées : elles se renseignent après l'acceptation.
const contactOf = (_p: ParcelInput) => ({});

export async function completeDetails(requestId: string, d: DeliveryDetails): Promise<void> {
  const { error } = await supabase().rpc("complete_request_details", {
    p_request: requestId,
    p_contact: {
      handover_mode: d.handoverMode,
      pickup_city: d.pickupCity,
      pickup_address: d.pickupAddress,
      delivery_city: d.deliveryCity,
      delivery_address: d.deliveryAddress,
      recipient_first_name: d.recipientFirst,
      recipient_last_name: d.recipientLast,
      recipient_phone: d.recipientPhone,
      recipient_note: d.recipientNote,
      ...(d.pickupCoords ? { pickup_lat: d.pickupCoords.lat, pickup_lng: d.pickupCoords.lng } : {}),
      ...(d.deliveryCoords ? { delivery_lat: d.deliveryCoords.lat, delivery_lng: d.deliveryCoords.lng } : {}),
    },
  });
  if (error) throw new Error(error.message);
}

export async function proposeHandover(requestId: string, mode: string, place: string, when: string): Promise<void> {
  const { error } = await supabase().rpc("propose_handover", { p_request: requestId, p_mode: mode, p_place: place, p_when: when || null });
  if (error) throw new Error(error.message);
}

export async function confirmHandover(requestId: string): Promise<void> {
  const { error } = await supabase().rpc("confirm_handover", { p_request: requestId });
  if (error) throw new Error(error.message);
}

// Annule les demandes directes restées 48 h sans réponse du GP (aucune tâche planifiée nécessaire).
export async function expireStaleRequests(): Promise<void> {
  try { await supabase().rpc("expire_stale_requests"); } catch { /* sans effet : la liste s'affiche quand même */ }
}

export const RESPONSE_HOURS = 48;
export const responseDeadline = (createdAt: string) => new Date(new Date(createdAt).getTime() + RESPONSE_HOURS * 3600 * 1000);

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
