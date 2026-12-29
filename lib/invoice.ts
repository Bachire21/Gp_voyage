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
  sender_id: string;
  description: string | null;
  quantity: number | null;
  dimensions: string | null;
  declared_value_eur: number | null;
  sender: { full_name: string } | null;
  trips: { flight_date: string; price_per_kg: number | null; traveler_id: string; profiles: { full_name: string } | null } | null;
};
type Contacts = {
  pickup_city: string | null; pickup_address: string | null; delivery_city: string | null; delivery_address: string | null;
  recipient_first_name: string | null; recipient_last_name: string | null; recipient_phone: string | null;
};
type Agreement = { mode: string; place: string; when_text: string | null; confirmed_at: string | null };

// Statuts à partir desquels un tarif est convenu (une facture a un sens).
export const INVOICE_STATUSES = ["accepted", "paid", "handed_over", "picked_up", "in_transit", "arrived", "delivered", "closed"];

const CUR: Record<string, string> = { MAD: "DH", XOF: "FCFA", EUR: "EUR" };
// Montant sans espace insécable (non pris en charge par la police du PDF).
const fmt = (n: number, c: string) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, " ")} ${CUR[c] ?? c}`;
const day = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

// Génère et télécharge la facture PDF d'une demande, à partir des données réelles (les droits de lecture sont ceux de la base).
export async function downloadInvoice(requestId: string): Promise<void> {
  const sb = supabase();
  const { data, error } = await sb
    .from("shipment_requests")
    .select("id, status, weight_kg, parcel_type, transport_price, service_fee, currency, from_city, to_city, created_at, sender_id, description, quantity, dimensions, declared_value_eur, sender:profiles!sender_id(full_name), trips(flight_date, price_per_kg, traveler_id, profiles!traveler_id(full_name))")
    .eq("id", requestId)
    .maybeSingle();
  if (error || !data) throw new Error("Impossible de lire cette demande.");
  const r = data as unknown as Row;
  // Devise de la valeur déclarée (colonne ajoutée par le script 022) : EUR pour les anciennes demandes.
  const dc = await sb.from("shipment_requests").select("declared_currency").eq("id", requestId).maybeSingle();
  const decCur = CUR[(dc.data as { declared_currency?: string } | null)?.declared_currency ?? "EUR"] ?? "EUR";
  if (r.transport_price === null || r.service_fee === null || !r.currency || !INVOICE_STATUSES.includes(r.status)) {
    throw new Error("La facture sera disponible une fois le tarif accepté.");
  }
  // Informations complémentaires : chacune est facultative, la facture reste valable si l'une manque.
  const { data: au } = await sb.auth.getUser();
  const me = au?.user?.id ?? null;
  const imSender = me === r.sender_id;
  const [ctR, agR, phR, opR] = await Promise.all([
    sb.from("request_contacts").select("pickup_city, pickup_address, delivery_city, delivery_address, recipient_first_name, recipient_last_name, recipient_phone").eq("request_id", requestId).maybeSingle(),
    sb.from("handover_agreements").select("mode, place, when_text, confirmed_at").eq("request_id", requestId).maybeSingle(),
    me ? sb.from("profile_private").select("phone").eq("user_id", me).maybeSingle() : Promise.resolve({ data: null }),
    sb.rpc("counterpart_phone", { p_request: requestId }),
  ]);
  const ct = (ctR.data ?? null) as Contacts | null;
  const ag = (agR.data ?? null) as Agreement | null;
  const myPhone = (phR.data as { phone?: string } | null)?.phone ?? null;
  const otherPhone = typeof opR.data === "string" ? opR.data : null;
  const clientPhone = imSender ? myPhone : otherPhone;
  const gpPhone = imSender ? otherPhone : myPhone;
  const clientEmail = imSender ? au?.user?.email ?? null : null;

  const transport = Number(r.transport_price);
  const fee = Number(r.service_fee);
  const ref = `GPV-${r.id.slice(0, 8).toUpperCase()}`;
  const isDocInv = r.parcel_type === "documents";
  const qtyInv = Math.max(1, Number(r.quantity ?? 1));
  const unit = isDocInv ? transport / qtyInv : r.trips?.price_per_kg ? Number(r.trips.price_per_kg) : transport / Number(r.weight_kg);

  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const LIMIT = 270;
  const band = () => {
    doc.setFillColor(10, 85, 53);
    doc.rect(0, 0, W, 34, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("SAMA-GP", 16, 16);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Maroc - Sénégal : voyagez, envoyez, connectez-vous", 16, 24);
    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("FACTURE", W - 16, 18, { align: "right" });
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(ref, W - 16, 26, { align: "right" });
    doc.setTextColor(30, 40, 35);
  };
  band();
  let y = 46;
  const room = (h: number) => { if (y + h > LIMIT) { doc.addPage(); band(); y = 46; } };
  const section = (title: string) => {
    room(16);
    y += 3;
    doc.setFillColor(228, 240, 234);
    doc.rect(16, y - 5, W - 32, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(title, 19, y + 0.5);
    y += 8;
  };
  const line = (label: string, value: string | null | undefined) => {
    const v = (value ?? "").trim() || "Non renseigné";
    const rows = doc.splitTextToSize(v, W - 32 - 54) as string[];
    room(rows.length * 5 + 3);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(label, 19, y);
    doc.setFont("helvetica", "normal");
    doc.text(rows, 73, y);
    y += rows.length * 5 + 2;
  };

  section("Facture");
  line("Référence", ref);
  line("Date d'émission", day(new Date().toISOString()));
  line("Demande créée le", day(r.created_at));
  line("Statut du colis", STATUS_FR[r.status] ?? r.status);

  section("Client (expéditeur)");
  line("Nom", r.sender?.full_name);
  line("Téléphone", clientPhone);
  if (clientEmail) line("E-mail", clientEmail);

  section("Voyageur GP (transporteur)");
  line("Nom", r.trips?.profiles?.full_name);
  line("Téléphone", gpPhone);

  section("Trajet");
  line("Vol", `${r.from_city} -> ${r.to_city}`);
  if (r.trips) line("Date du vol", day(r.trips.flight_date));

  section("Colis");
  line("Type", r.parcel_type);
  line("Description", r.description);
  line("Quantité", r.quantity ? String(r.quantity) : null);
  if (r.parcel_type !== "documents") line("Poids", `${r.weight_kg} kg`);
  line("Dimensions", r.dimensions);
  line("Valeur déclarée", r.declared_value_eur !== null && Number(r.declared_value_eur) > 0 ? `${r.declared_value_eur} ${decCur}` : null);

  section("Remise 1 : du client au GP");
  line("Ville", ct?.pickup_city);
  line("Adresse", ct?.pickup_address);
  section("Remise 2 : du GP au destinataire");
  line("Ville", ct?.delivery_city);
  line("Adresse", ct?.delivery_address);
  line("Destinataire", [ct?.recipient_first_name, ct?.recipient_last_name].filter(Boolean).join(" "));
  line("Téléphone", ct?.recipient_phone);
  if (ag) line("Remise convenue", `${MODE_FR[ag.mode] ?? ag.mode} : ${ag.place}${ag.when_text ? ` (${ag.when_text})` : ""}${ag.confirmed_at ? "" : " - en attente de confirmation"}`);

  section("Détail du prix");
  room(40);
  doc.setFont("helvetica", "bold");
  doc.text("Désignation", 19, y);
  doc.text("Montant", W - 19, y, { align: "right" });
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.text(isDocInv ? `Transport : ${qtyInv} document${qtyInv > 1 ? "s" : ""} x ${fmt(unit, r.currency)} / document (tarif fixe fixé par le GP)` : `Transport : ${r.weight_kg} kg x ${fmt(unit, r.currency)} / kg (tarif fixé par le GP)`, 19, y);
  doc.text(fmt(transport, r.currency), W - 19, y, { align: "right" });
  y += 7;
  doc.text("Frais de service SAMA-GP", 19, y);
  doc.text(fmt(fee, r.currency), W - 19, y, { align: "right" });
  y += 4;
  doc.setDrawColor(10, 85, 53);
  doc.line(16, y, W - 16, y);
  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("TOTAL", 19, y);
  doc.text(fmt(transport + fee, r.currency), W - 19, y, { align: "right" });
  y += 9;

  room(24);
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(95, 110, 102);
  const notes = [
    "Paiement : SAMA-GP n'encaisse aucun paiement. Le règlement se fait directement entre le client et le voyageur GP, à la remise validée.",
    "SAMA-GP est un intermédiaire : ce document est généré à partir des informations de la demande et ne remplace pas une facture fiscale.",
    "Annulation, remise et réclamations : voir la page « Annulation, remise et réclamations » de l'application.",
  ];
  for (const n of notes) {
    const rows = doc.splitTextToSize(n, W - 32) as string[];
    room(rows.length * 4 + 2);
    doc.text(rows, 16, y);
    y += rows.length * 4 + 2;
  }
  doc.save(`Facture-${ref}.pdf`);
}

const MODE_FR: Record<string, string> = { gp_collects: "Le GP vient récupérer le colis", meeting_point: "Point de rendez-vous", airport: "Remise à l'aéroport" };
const STATUS_FR: Record<string, string> = { accepted: "Acceptée", paid: "Payée", handed_over: "Remis", picked_up: "Pris en charge", in_transit: "En vol", arrived: "Arrivé", delivered: "Livré", closed: "Clôturé" };
