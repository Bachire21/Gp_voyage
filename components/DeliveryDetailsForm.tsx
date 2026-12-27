"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import FormField from "@/components/FormField";
import { Country, DIAL, nameError, normalizePhone, phoneOk } from "@/lib/validation";
import { DeliveryDetails, HANDOVER_MODES, completeDetails } from "@/lib/requests";
import { CITIES } from "@/lib/cities";
import AddressField, { Coords } from "@/components/AddressField";

export type SavedContacts = {
  handover_mode?: string | null; pickup_city?: string | null; delivery_city?: string | null; pickup_address: string | null; delivery_address: string | null;
  pickup_lat?: number | null; pickup_lng?: number | null; delivery_lat?: number | null; delivery_lng?: number | null;
  recipient_first_name: string | null; recipient_last_name: string | null; recipient_phone: string | null; recipient_note: string | null;
} | null;

// Étape 2 de la demande : après l'acceptation du GP, le client renseigne adresses et destinataire.
export default function DeliveryDetailsForm({ requestId, fromCity, toCity, initial, onDone, onCancel }: {
  requestId: string; fromCity: string; toCity: string; initial: SavedContacts; onDone: () => void; onCancel?: () => void;
}) {
  const originCountry: Country = fromCity === "Casablanca" ? "Maroc" : "Sénégal";
  const destCountry: Country = toCity === "Casablanca" ? "Maroc" : "Sénégal";
  const [handover, setHandover] = useState(initial?.handover_mode ?? "");
  const [pickupCity, setPickupCity] = useState(initial?.pickup_city ?? "");
  const [deliveryCity, setDeliveryCity] = useState(initial?.delivery_city ?? "");
  const [pickup, setPickup] = useState(initial?.pickup_address ?? "");
  const [delivery, setDelivery] = useState(initial?.delivery_address ?? "");
  const [pCoords, setPCoords] = useState<Coords>(initial?.pickup_lat != null && initial?.pickup_lng != null ? { lat: Number(initial.pickup_lat), lng: Number(initial.pickup_lng) } : null);
  const [dCoords, setDCoords] = useState<Coords>(initial?.delivery_lat != null && initial?.delivery_lng != null ? { lat: Number(initial.delivery_lat), lng: Number(initial.delivery_lng) } : null);
  const [first, setFirst] = useState(initial?.recipient_first_name ?? "");
  const [last, setLast] = useState(initial?.recipient_last_name ?? "");
  const [phone, setPhone] = useState(initial?.recipient_phone ?? "");
  const [note, setNote] = useState(initial?.recipient_note ?? "");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const phoneNorm = normalizePhone(phone, destCountry);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (pickupCity.trim().length < 2) v.pickupCity = `Indiquez la ville de récupération (${originCountry}).`;
    if (deliveryCity.trim().length < 2) v.deliveryCity = `Indiquez la ville de livraison (${destCountry}).`;
    if (pickup.trim().length < 3) v.pickup = "Indiquez l'adresse ou le point de récupération.";
    if (delivery.trim().length < 3) v.delivery = "Indiquez l'adresse ou le point de livraison.";
    const f = nameError(first, "Le prénom du destinataire"); if (f) v.first = f;
    const l = nameError(last, "Le nom du destinataire"); if (l) v.last = l;
    if (!phoneOk(phoneNorm) || !phoneNorm.startsWith(DIAL[destCountry])) v.phone = `Numéro valide en ${destCountry} requis (${DIAL[destCountry]}…).`;
    if (note.length > 200) v.note = "200 caractères maximum.";
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setErr(null);
    const d: DeliveryDetails = { handoverMode: handover, pickupCity: pickupCity.trim(), pickupAddress: pickup.trim(), deliveryCity: deliveryCity.trim(), deliveryAddress: delivery.trim(), recipientFirst: first.trim(), recipientLast: last.trim(), recipientPhone: phoneNorm, recipientNote: note.trim(), pickupCoords: pCoords, deliveryCoords: dCoords };
    try {
      await completeDetails(requestId, d);
      onDone(); // succès affiché seulement après la confirmation du serveur
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Enregistrement impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <strong>1. Récupération chez le client ({originCountry})</strong>
      <FormField id="d-pcity" label="Ville de récupération" list="cities-origin" autoComplete="off" value={pickupCity} onChange={(e) => setPickupCity(e.target.value)} error={errors.pickupCity} hint={`N'importe quelle ville du ${originCountry === "Maroc" ? "Maroc" : "Sénégal"} : le colis voyage ensuite depuis ${fromCity}.`} />
      <datalist id="cities-origin">{CITIES[originCountry].map((c) => <option key={c} value={c} />)}</datalist>
      <AddressField id="d-pickup" label="Adresse ou point de récupération" value={pickup} coords={pCoords} country={originCountry} locate error={errors.pickup}
        onChange={(t, c, city) => { setPickup(t); setPCoords(c); if (city && !pickupCity.trim()) setPickupCity(city); }} />
      <strong>2. Livraison au destinataire ({destCountry})</strong>
      <FormField id="d-dcity" label="Ville de livraison" list="cities-dest" autoComplete="off" value={deliveryCity} onChange={(e) => setDeliveryCity(e.target.value)} error={errors.deliveryCity} hint={`N'importe quelle ville : le colis arrive à ${toCity}, puis le GP et le destinataire conviennent de la remise.`} />
      <datalist id="cities-dest">{CITIES[destCountry].map((c) => <option key={c} value={c} />)}</datalist>
      <AddressField id="d-delivery" label="Adresse ou point de livraison" value={delivery} coords={dCoords} country={destCountry} error={errors.delivery}
        onChange={(t, c, city) => { setDelivery(t); setDCoords(c); if (city && !deliveryCity.trim()) setDeliveryCity(city); }} />
      <strong>Destinataire</strong>
      <FormField id="d-first" label="Prénom" autoComplete="off" value={first} onChange={(e) => setFirst(e.target.value)} error={errors.first} />
      <FormField id="d-last" label="Nom" autoComplete="off" value={last} onChange={(e) => setLast(e.target.value)} error={errors.last} />
      <FormField id="d-phone" label="Téléphone" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} hint={`Numéro en ${destCountry} (${DIAL[destCountry]})`} />
      <div className="ff">
        <label htmlFor="d-note">Informations complémentaires (facultatif)</label>
        <textarea id="d-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        {errors.note && <span className="ff-err" role="alert">{errors.note}</span>}
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <strong>Ma préférence pour la remise (facultatif)</strong>
        <span className="muted">C&apos;est une préférence : la remise est ensuite convenue avec le GP dans la discussion.</span>
        {HANDOVER_MODES.map((m) => (
          <label key={m.value} className="handover-opt" data-on={handover === m.value}>
            <input type="radio" name="handover-pref" checked={handover === m.value} onChange={() => setHandover(m.value)} />
            <span><strong>{m.label}</strong><span className="muted">{m.hint}</span></span>
          </label>
        ))}
      </div>
      <span className="muted">Ces coordonnées ne sont visibles que par vous et par le GP qui a accepté votre demande.</span>
      {err && <div className="error" role="alert">{err}</div>}
      <button className="btn" disabled={busy}>{busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Enregistrement…</> : "Enregistrer"}</button>
      {onCancel && <button type="button" className="btn secondary" onClick={onCancel}>Annuler</button>}
    </form>
  );
}
