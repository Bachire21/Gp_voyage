import { supabase } from "@/lib/supabase";

type Row = {
  id: string;
  status: string;
  weight_kg: number;
  parcel_type: string | null;
  transport_price: number | null;
  service_fee: number | null;
  currency: string | null;
  from_city: string;
  to_city: string;
  created_at: string;
  sender: { full_name: string } | null;
  trips: { flight_date: string; profiles: { full_name: string } | null } | null;
};

// Statuts à partir desquels un tarif est convenu (une facture a un sens).
export const INVOICE_STATUSES = ["accepted", "paid", "handed_over", "picked_up", "in_transit", "arrived", "delivered", "closed"];

const CUR: Record<string, string> = { MAD: "DH", XOF: "FCFA", EUR: "EUR" };
// Montant sans espace insécable (non pris en charge par la police du PDF).
const fmt = (n: number, c: string) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, " ")} ${CUR[c] ?? c}`;
const day = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

// Génère et télécharge la facture PDF d'une demande, à partir des données réelles (les droits de lecture sont ceux de la base).
export async function downloadInvoice(requestId: string): Promise<void> {
  const { data, error } = await supabase()
    .from("shipment_requests")
    .select("id, status, weight_kg, parcel_type, transport_price, service_fee, currency, from_city, to_city, created_at, sender:profiles!sender_id(full_name), trips(flight_date, profiles!traveler_id(full_name))")
    .eq("id", requestId)
    .maybeSingle();
  if (error || !data) throw new Error("Impossible de lire cette demande.");
  const r = data as unknown as Row;
  if (r.transport_price === null || r.service_fee === null || !r.currency || !INVOICE_STATUSES.includes(r.status)) {
    throw new Error("La facture sera disponible une fois le tarif accepté.");
  }
  const transport = Number(r.transport_price);
  const fee = Number(r.service_fee);
  const ref = `GPV-${r.id.slice(0, 8).toUpperCase()}`;

  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  doc.setFillColor(10, 85, 53);
  doc.rect(0, 0, W, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("GP VOYAGE", 16, 16);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text("Maroc - Sénégal : voyagez, envoyez, connectez-vous", 16, 24);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("FACTURE", W - 16, 18, { align: "right" });

  doc.setTextColor(30, 40, 35);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  let y = 48;
  const line = (label: string, value: string) => {
    doc.setFont("helvetica", "bold");
    doc.text(label, 16, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, 70, y);
    y += 7;
  };
  line("Référence", ref);
  line("Date d'émission", day(new Date().toISOString()));
  line("Demande créée le", day(r.created_at));
  line("Client", r.sender?.full_name ?? "—");
  line("Voyageur GP", r.trips?.profiles?.full_name ?? "—");
  line("Trajet", `${r.from_city} -> ${r.to_city}`);
  if (r.trips) line("Date du vol", day(r.trips.flight_date));
  line("Poids du colis", `${r.weight_kg} kg`);

  y += 6;
  doc.setFillColor(228, 240, 234);
  doc.rect(16, y - 5, W - 32, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.text("Désignation", 20, y + 1);
  doc.text("Montant", W - 20, y + 1, { align: "right" });
  y += 12;
  doc.setFont("helvetica", "normal");
  doc.text(`Transport du colis (${r.weight_kg} kg) par le voyageur GP`, 20, y);
  doc.text(fmt(transport, r.currency), W - 20, y, { align: "right" });
  y += 8;
  doc.text("Frais de service GP Voyage", 20, y);
  doc.text(fmt(fee, r.currency), W - 20, y, { align: "right" });
  y += 5;
  doc.setDrawColor(10, 85, 53);
  doc.line(16, y, W - 16, y);
  y += 9;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("TOTAL", 20, y);
  doc.text(fmt(transport + fee, r.currency), W - 20, y, { align: "right" });

  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(95, 110, 102);
  doc.text("Document généré par GP Voyage à partir des informations de la demande. Il ne remplace pas une facture fiscale.", 16, 281);
  doc.text("Gardez vos échanges et vos paiements sur la plateforme.", 16, 286);
  doc.save(`Facture-${ref}.pdf`);
}
