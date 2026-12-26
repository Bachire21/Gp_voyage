"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, ImagePlus, Loader2, X } from "lucide-react";
import { useAuthGate } from "@/components/AuthGate";
import FormField from "@/components/FormField";
import TripCard from "@/components/TripCard";
import { dateFr, money } from "@/lib/format";
import { validateImage } from "@/lib/image";
import { HANDOVER_MODES, PARCEL_TYPES, ParcelInput, createOpenRequest, createRequest, estimate, handoverLabel, parcelTypeLabel, uploadPhotos } from "@/lib/requests";
import { DIRECTIONS, TripRow, getTrip, searchTrips } from "@/lib/trips";
import { Country, DIAL, nameError, normalizePhone, phoneOk } from "@/lib/validation";

type Errors = Record<string, string | undefined>;
type StepKey = "colis" | "remise" | "voyageur" | "envoi";
const LABEL: Record<StepKey, string> = { colis: "Mon colis", remise: "Remise", voyageur: "Voyageur", envoi: "Envoi" };
const MAX_PHOTOS = 3;
const today = () => new Date().toISOString().slice(0, 10);

// Parcours « Envoyer un colis » : colis → remise et destinataire → voyageur compatible → envoi.
// Avec ?trip=<id> (depuis la fiche d'un GP), le voyageur est déjà choisi : l'étape « Voyageur » disparaît.
function Wizard() {
  const router = useRouter();
  const params = useSearchParams();
  const tripId = params.get("trip");
  const { user, ready } = useAuthGate();

  const [step, setStep] = useState<StepKey>("colis");
  const [sens, setSens] = useState(DIRECTIONS[0].value);
  const [parcelType, setParcelType] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [weight, setWeight] = useState("");
  const [dimensions, setDimensions] = useState("");
  const [description, setDescription] = useState("");
  const [declared, setDeclared] = useState("");
  const [instructions, setInstructions] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [handoverMode, setHandoverMode] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [desiredDate, setDesiredDate] = useState("");
  const [rFirst, setRFirst] = useState("");
  const [rLast, setRLast] = useState("");
  const [rPhone, setRPhone] = useState("");
  const [rNote, setRNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [trips, setTrips] = useState<TripRow[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<TripRow | null>(null);
  const [openMode, setOpenMode] = useState(false);
  const [tripError, setTripError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; failed: number } | null>(null);

  const steps: StepKey[] = tripId ? ["colis", "remise", "envoi"] : ["colis", "remise", "voyageur", "envoi"];
  const idx = steps.indexOf(step);

  useEffect(() => {
    if (ready && !user) router.replace("/connexion");
  }, [ready, user, router]);

  // Trajet imposé par l'adresse : on le charge et on fixe le sens.
  useEffect(() => {
    if (!tripId || !user) return;
    getTrip(tripId)
      .then((t) => {
        if (!t) setTripError("Ce trajet n'est plus disponible.");
        else {
          setChosen(t);
          setSens(`${t.from_city}-${t.to_city}`);
        }
      })
      .catch(() => setTripError("Impossible de charger ce trajet pour le moment."));
  }, [tripId, user]);

  const previews = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const w = Number(weight);
  const [from, to] = sens.split("-");
  const destCountry: Country = to === "Casablanca" ? "Maroc" : "Sénégal";
  const originCountry: Country = from === "Casablanca" ? "Maroc" : "Sénégal";

  function addPhotos(list: FileList | null) {
    setPhotoError(null);
    if (!list) return;
    const next = [...photos];
    for (const f of Array.from(list)) {
      if (next.length >= MAX_PHOTOS) {
        setPhotoError(`${MAX_PHOTOS} photos maximum.`);
        break;
      }
      try {
        validateImage(f);
        next.push(f);
      } catch (e) {
        setPhotoError(e instanceof Error ? e.message : "Photo refusée.");
      }
    }
    setPhotos(next);
  }

  function validateParcel() {
    const e: Errors = {};
    if (!parcelType) e.parcelType = "Choisissez le type de colis.";
    const q = Number(quantity);
    if (!Number.isInteger(q) || q < 1 || q > 100) e.quantity = "Quantité entre 1 et 100.";
    if (!weight || !(w >= 0.5)) e.weight = "Indiquez un poids d'au moins 0,5 kg.";
    else if (w > 50) e.weight = "Poids maximum : 50 kg.";
    else if (chosen && w > Number(chosen.kg_left)) e.weight = `Ce voyageur n'a que ${chosen.kg_left} kg disponibles.`;
    if (description.trim().length < 3) e.description = "Décrivez le contenu du colis.";
    const d = Number(declared);
    if (declared === "" || Number.isNaN(d) || d < 0) e.declared = "Indiquez la valeur déclarée.";
    else if (d > 150) e.declared = "Valeur déclarée : 150 € maximum.";
    if (dimensions.length > 60) e.dimensions = "60 caractères maximum.";
    if (instructions.length > 300) e.instructions = "300 caractères maximum.";
    if (!agree) e.agree = "Vous devez confirmer que le colis ne contient aucun objet interdit.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  const phoneNorm = normalizePhone(rPhone, destCountry);

  function validateRemise() {
    const e: Errors = {};
    if (!HANDOVER_MODES.some((m) => m.value === handoverMode)) e.handoverMode = "Choisissez comment vous remettez le colis au voyageur.";
    if (pickupAddress.trim().length < 3) e.pickupAddress = "Indiquez l'adresse ou le point de récupération.";
    if (deliveryAddress.trim().length < 3) e.deliveryAddress = "Indiquez l'adresse ou le point de livraison.";
    const f = nameError(rFirst, "Le prénom du destinataire");
    if (f) e.rFirst = f;
    const l = nameError(rLast, "Le nom du destinataire");
    if (l) e.rLast = l;
    if (!phoneOk(phoneNorm) || !phoneNorm.startsWith(DIAL[destCountry])) e.rPhone = `Numéro valide en ${destCountry} requis (${DIAL[destCountry]}…).`;
    if (desiredDate && (desiredDate < today() || (chosen && desiredDate > chosen.flight_date))) {
      e.desiredDate = chosen ? "La date doit être comprise entre aujourd'hui et la date du vol." : "La date ne peut pas être passée.";
    }
    if (rNote.length > 200) e.rNote = "200 caractères maximum.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function goColis(e: React.FormEvent) {
    e.preventDefault();
    if (validateParcel()) {
      setErrors({});
      setStep("remise");
    }
  }

  async function goRemise(e: React.FormEvent) {
    e.preventDefault();
    if (!validateRemise()) return;
    setErrors({});
    if (tripId) {
      setSendError(null);
      setStep("envoi");
      return;
    }
    setStep("voyageur");
    setTrips(null);
    setSearchError(null);
    try {
      setTrips(await searchTrips({ from, to, kg: w }));
    } catch {
      setSearchError("Impossible de charger les voyageurs pour le moment.");
    }
  }

  async function send() {
    if (!chosen && !openMode) return;
    setBusy(true);
    setSendError(null);
    const input: ParcelInput = {
      weight: w,
      description: description.trim(),
      declared: Number(declared),
      parcelType,
      quantity: Number(quantity),
      dimensions: dimensions.trim(),
      instructions: instructions.trim(),
      desiredDate,
      handoverMode,
      pickupAddress: pickupAddress.trim(),
      deliveryAddress: deliveryAddress.trim(),
      recipientFirst: rFirst.trim(),
      recipientLast: rLast.trim(),
      recipientPhone: phoneNorm,
      recipientNote: rNote.trim(),
    };
    let id: string;
    try {
      id = openMode ? await createOpenRequest(from, to, input) : await createRequest(chosen!.id, input);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Envoi impossible. Réessayez.");
      setBusy(false);
      return;
    }
    const failed = photos.length ? await uploadPhotos(id, photos) : 0;
    if (failed === 0) router.push(`/mes-colis/${id}`);
    else {
      setCreated({ id, failed });
      setBusy(false);
    }
  }

  function back() {
    setErrors({});
    setStep(steps[Math.max(0, idx - 1)]);
  }

  if (!ready || !user) return <main className="muted">Chargement…</main>;

  const est = chosen ? estimate(w, chosen.price_per_kg) : null;

  if (created) {
    return (
      <main className="stack">
        <h1>Demande envoyée</h1>
        <div className="notice" role="status">
          Votre demande est bien enregistrée, mais {created.failed} photo{created.failed > 1 ? "s" : ""} n&apos;{created.failed > 1 ? "ont" : "a"} pas pu être envoyée{created.failed > 1 ? "s" : ""}.
          Le voyageur a reçu la demande sans {created.failed > 1 ? "ces photos" : "cette photo"}. Vous pouvez en parler avec lui par message.
        </div>
        <Link className="btn" href={`/mes-colis/${created.id}`}>Voir ma demande</Link>
      </main>
    );
  }

  return (
    <main className="stack">
      {idx === 0 ? (
        <Link href={tripId ? `/trajets/${tripId}` : "/"} className="back"><ArrowLeft size={20} aria-hidden="true" /> {tripId ? "Fiche du voyageur" : "Accueil"}</Link>
      ) : (
        <button type="button" className="back" onClick={back} style={{ background: "none", border: 0, cursor: "pointer", padding: 0 }}>
          <ArrowLeft size={20} aria-hidden="true" /> Retour
        </button>
      )}
      <h1>Envoyer un colis</h1>
      {tripError && <div className="error" role="alert">{tripError}</div>}

      <ol className="steps" aria-label="Progression">
        {steps.map((k, i) => (
          <li key={k} data-state={i < idx ? "done" : i === idx ? "current" : "todo"} aria-current={i === idx ? "step" : undefined}>
            <span className="steps-dot">{i < idx ? <Check size={14} aria-hidden="true" /> : i + 1}</span>
            <span>{LABEL[k]}</span>
          </li>
        ))}
      </ol>

      {step === "colis" && (
        <form className="card stack form-card" onSubmit={goColis} noValidate>
          {tripId ? (
            chosen && <div className="notice">Trajet choisi : {chosen.from_city} → {chosen.to_city}, vol le {dateFr(chosen.flight_date)} avec {chosen.profiles?.full_name ?? "ce voyageur"}.</div>
          ) : (
            <div className="ff">
              <label htmlFor="sens">Sens du trajet</label>
              <select id="sens" value={sens} onChange={(e) => setSens(e.target.value)}>
                {DIRECTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            </div>
          )}
          <div className="ff">
            <label htmlFor="ptype">Type de colis</label>
            <select id="ptype" value={parcelType} onChange={(e) => setParcelType(e.target.value)} aria-invalid={errors.parcelType ? true : undefined}>
              <option value="">Choisir…</option>
              {PARCEL_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {errors.parcelType && <span className="ff-err" role="alert">{errors.parcelType}</span>}
          </div>
          <div className="ff">
            <label htmlFor="description">Contenu du colis</label>
            <textarea id="description" name="description" rows={3} placeholder="Ex. 3 robes, 2 paires de chaussures…" value={description} onChange={(e) => setDescription(e.target.value)} aria-invalid={errors.description ? true : undefined} />
            {errors.description && <span className="ff-err" role="alert">{errors.description}</span>}
          </div>
          <FormField id="quantity" label="Quantité (nombre de colis ou d'objets)" type="number" inputMode="numeric" min="1" max="100" value={quantity} onChange={(e) => setQuantity(e.target.value)} error={errors.quantity} />
          <FormField id="weight" label="Poids estimé (kg)" type="number" inputMode="decimal" min="0.5" step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} error={errors.weight} />
          <FormField id="dimensions" label="Dimensions (facultatif)" placeholder="Ex. 40 × 30 × 20 cm" value={dimensions} onChange={(e) => setDimensions(e.target.value)} error={errors.dimensions} />
          <FormField id="declared" label="Valeur déclarée (€, maximum 150)" type="number" inputMode="decimal" min="0" max="150" value={declared} onChange={(e) => setDeclared(e.target.value)} error={errors.declared} />
          <div className="ff">
            <label htmlFor="instructions">Instructions particulières (facultatif)</label>
            <textarea id="instructions" rows={2} placeholder="Ex. fragile, à garder au frais…" value={instructions} onChange={(e) => setInstructions(e.target.value)} aria-invalid={errors.instructions ? true : undefined} />
            {errors.instructions && <span className="ff-err" role="alert">{errors.instructions}</span>}
          </div>
          <div className="ff">
            <span className="ff-label">Photos du colis (facultatif, {MAX_PHOTOS} maximum)</span>
            <div className="photos">
              {previews.map((u, i) => (
                <div className="photo" key={u}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u} alt={`Photo ${i + 1} du colis`} />
                  <button type="button" aria-label={`Retirer la photo ${i + 1}`} onClick={() => setPhotos(photos.filter((_, j) => j !== i))}><X size={16} aria-hidden="true" /></button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <label className="photo add">
                  <ImagePlus size={22} aria-hidden="true" />
                  <span>Ajouter</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
                </label>
              )}
            </div>
            {photoError && <span className="ff-err" role="alert">{photoError}</span>}
          </div>
          <div className="notice">
            Le voyageur peut ouvrir et contrôler votre colis avant de l&apos;accepter. Les objets interdits (armes, stupéfiants,
            médicaments soumis à ordonnance, espèces, produits contrefaits) sont refusés.
          </div>
          <div className="ff">
            <label className="check">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>Mon colis ne contient aucun objet interdit.</span>
            </label>
            {errors.agree && <span className="ff-err" role="alert">{errors.agree}</span>}
          </div>
          <button className="btn" disabled={Boolean(tripId) && !chosen}>Continuer</button>
        </form>
      )}

      {step === "remise" && (
        <form className="card stack form-card" onSubmit={goRemise} noValidate>
          <h2>Remise du colis au voyageur</h2>
          <div className="stack" role="radiogroup" aria-label="Mode de remise du colis" style={{ gap: 8 }}>
            {HANDOVER_MODES.map((m) => (
              <label key={m.value} className="handover-opt" data-on={handoverMode === m.value}>
                <input type="radio" name="handover" value={m.value} checked={handoverMode === m.value} onChange={() => setHandoverMode(m.value)} />
                <span><strong>{m.label}</strong><span className="muted">{m.hint}</span></span>
              </label>
            ))}
            {errors.handoverMode && <span className="ff-err" role="alert">{errors.handoverMode}</span>}
          </div>
          <h2>Récupération et livraison</h2>
          <FormField id="pickup" label={`Adresse ou point de récupération (${originCountry})`} value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} error={errors.pickupAddress} hint={`Ville de départ : ${from}`} />
          <FormField id="delivery" label={`Adresse ou point de livraison (${destCountry})`} value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} error={errors.deliveryAddress} hint={`Ville d'arrivée : ${to}`} />
          <FormField id="desired" label="Date souhaitée (facultatif)" type="date" min={today()} max={chosen?.flight_date} value={desiredDate} onChange={(e) => setDesiredDate(e.target.value)} error={errors.desiredDate} />
          <h2>Destinataire</h2>
          <FormField id="rfirst" label="Prénom" autoComplete="off" value={rFirst} onChange={(e) => setRFirst(e.target.value)} error={errors.rFirst} />
          <FormField id="rlast" label="Nom" autoComplete="off" value={rLast} onChange={(e) => setRLast(e.target.value)} error={errors.rLast} />
          <FormField id="rphone" label="Téléphone" type="tel" inputMode="tel" autoComplete="off" value={rPhone} onChange={(e) => setRPhone(e.target.value)} error={errors.rPhone} hint={`Numéro en ${destCountry} (${DIAL[destCountry]})`} />
          <div className="ff">
            <label htmlFor="rnote">Informations complémentaires (facultatif)</label>
            <textarea id="rnote" rows={2} value={rNote} onChange={(e) => setRNote(e.target.value)} aria-invalid={errors.rNote ? true : undefined} />
            {errors.rNote && <span className="ff-err" role="alert">{errors.rNote}</span>}
          </div>
          <span className="muted">Les coordonnées du destinataire ne sont visibles que par vous et par le voyageur après son acceptation.</span>
          <button className="btn">{tripId ? "Voir le récapitulatif" : "Choisir un voyageur"}</button>
        </form>
      )}

      {step === "voyageur" && (
        <section className="stack">
          <p className="muted">Voyageurs sur {sens.replace("-", " → ")} avec au moins {w} kg disponibles.</p>
          {searchError && <div className="error" role="alert">{searchError}</div>}
          {!searchError && trips === null && <span className="muted">Chargement…</span>}
          {trips?.length === 0 && (
            <div className="notice">
              Aucun voyageur disponible pour ce colis pour le moment.
              <button type="button" className="inline-link" style={{ background: "none", border: 0, cursor: "pointer", marginLeft: 6 }} onClick={() => setStep("colis")}>Modifier mon colis</button>
            </div>
          )}
          {trips
            ?.filter((t) => !desiredDate || desiredDate <= t.flight_date)
            .map((t) => (
              <TripCard key={t.id} trip={t} onSelect={() => { setChosen(t); setOpenMode(false); setSendError(null); setStep("envoi"); }} />
            ))}
          <div className="card stack">
            <h2>Aucun GP ne vous convient ?</h2>
            <span className="muted">Publiez votre demande : les GP compatibles (même sens, kilos et date) vous proposeront un tarif, et vous choisirez.</span>
            <button type="button" className="btn secondary" onClick={() => { setOpenMode(true); setChosen(null); setSendError(null); setStep("envoi"); }}>Publier ma demande</button>
          </div>
        </section>
      )}

      {step === "envoi" && openMode && (
        <section className="card stack">
          <h2>Récapitulatif de votre demande</h2>
          <div className="kv"><span className="muted">Trajet</span><span>{from} → {to}</span></div>
          <div className="kv"><span className="muted">Colis</span><span>{parcelTypeLabel(parcelType)} · {quantity} × · {w} kg · {description.trim()}</span></div>
          <div className="kv"><span className="muted">Valeur déclarée</span><span>{money(Number(declared), "EUR")}</span></div>
          <div className="kv"><span className="muted">Remise au GP</span><span>{handoverLabel(handoverMode)}</span></div>
          <div className="kv"><span className="muted">Récupération</span><span>{pickupAddress.trim()}</span></div>
          <div className="kv"><span className="muted">Livraison</span><span>{deliveryAddress.trim()}</span></div>
          {desiredDate && <div className="kv"><span className="muted">Date souhaitée</span><span>{dateFr(desiredDate)}</span></div>}
          <div className="kv"><span className="muted">Destinataire</span><span>{rFirst.trim()} {rLast.trim()} · {phoneNorm}</span></div>
          {photos.length > 0 && <div className="kv"><span className="muted">Photos</span><span>{photos.length}</span></div>}
          <div className="notice">Le prix n&apos;est pas encore connu : il sera fixé par la proposition que vous choisirez. Rien n&apos;est engagé avant votre choix.</div>
          {sendError && <div className="error" role="alert">{sendError}</div>}
          <button className="btn" onClick={send} disabled={busy}>
            {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Publication…</> : "Publier ma demande"}
          </button>
        </section>
      )}

      {step === "envoi" && !openMode && chosen && est && (
        <section className="card stack">
          <h2>Récapitulatif</h2>
          <div className="kv"><span className="muted">Voyageur</span><strong>{chosen.profiles?.full_name ?? "Voyageur"}</strong></div>
          <div className="kv"><span className="muted">Trajet</span><span>{chosen.from_city} → {chosen.to_city}</span></div>
          <div className="kv"><span className="muted">Date du vol</span><span>{dateFr(chosen.flight_date)}</span></div>
          <div className="kv"><span className="muted">Colis</span><span>{parcelTypeLabel(parcelType)} · {quantity} × · {w} kg · {description.trim()}</span></div>
          <div className="kv"><span className="muted">Valeur déclarée</span><span>{money(Number(declared), "EUR")}</span></div>
          <div className="kv"><span className="muted">Remise au GP</span><span>{handoverLabel(handoverMode)}</span></div>
          <div className="kv"><span className="muted">Récupération</span><span>{pickupAddress.trim()}</span></div>
          <div className="kv"><span className="muted">Livraison</span><span>{deliveryAddress.trim()}</span></div>
          {desiredDate && <div className="kv"><span className="muted">Date souhaitée</span><span>{dateFr(desiredDate)}</span></div>}
          <div className="kv"><span className="muted">Destinataire</span><span>{rFirst.trim()} {rLast.trim()} · {phoneNorm}</span></div>
          {photos.length > 0 && <div className="kv"><span className="muted">Photos</span><span>{photos.length}</span></div>}
          <div className="stack" style={{ gap: 6, fontSize: 14 }}>
            <div className="row"><span className="muted">Transport ({w} kg × {money(chosen.price_per_kg, chosen.currency)})</span><span>{money(est.transport, chosen.currency)}</span></div>
            <div className="row"><span className="muted">Frais de service GP (10 %)</span><span>{money(est.fee, chosen.currency)}</span></div>
            <div className="row"><strong>Total estimé</strong><span className="price">{money(est.total, chosen.currency)}</span></div>
          </div>
          {sendError && <div className="error" role="alert">{sendError}</div>}
          <button className="btn" onClick={send} disabled={busy}>
            {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Envoi…</> : "Envoyer la demande"}
          </button>
          <span className="muted">Le paiement en ligne sera ajouté dans une prochaine version : pour l&apos;instant, la demande est envoyée au voyageur sans paiement.</span>
        </section>
      )}
    </main>
  );
}

export default function EnvoyerColis() {
  return (
    <Suspense fallback={<main className="muted">Chargement…</main>}>
      <Wizard />
    </Suspense>
  );
}
