"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Apple, ArrowLeft, ArrowRight, Check, FileText, ImagePlus, Loader2, Minus, Package, Plus, Shirt, Smartphone, Sparkles, X } from "lucide-react";
import { useAuthGate } from "@/components/AuthGate";
import FormField from "@/components/FormField";
import TripCard from "@/components/TripCard";
import { SYMBOL, dateFr, money } from "@/lib/format";
import { validateImage } from "@/lib/image";
import { PARCEL_TYPES, ParcelInput, createOpenRequest, createRequest, docWeight, estimate, estimateFlat, parcelTypeLabel, uploadPhotos, RESPONSE_HOURS } from "@/lib/requests";
import { DIRECTIONS, TripRow, getTrip, searchTrips } from "@/lib/trips";
import { Country, DIAL, nameError, normalizePhone, phoneOk } from "@/lib/validation";

type Errors = Record<string, string | undefined>;
type StepKey = "colis" | "voyageur" | "envoi";
const LABEL: Record<StepKey, string> = { colis: "Mon colis", voyageur: "Voyageur", envoi: "Envoi" };
const MAX_PHOTOS = 3;
const TYPE_ICON: Record<string, typeof Package> = { vetements: Shirt, alimentaire: Apple, electronique: Smartphone, cosmetique: Sparkles, documents: FileText, autre: Package };
const today = () => new Date().toISOString().slice(0, 10);

// Parcours « Envoyer un colis » en deux temps : (1) demande courte : colis → voyageur compatible → envoi ;
// (2) après l'acceptation du GP, le client renseigne le destinataire et convient de la remise (fiche du colis).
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
  const [desiredDate, setDesiredDate] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [trips, setTrips] = useState<TripRow[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<TripRow | null>(null);
  const [openMode, setOpenMode] = useState(false);
  const [tripError, setTripError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; failed: number } | null>(null);

  const steps: StepKey[] = tripId ? ["colis", "envoi"] : ["colis", "voyageur", "envoi"];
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

  const qtyN = Number(quantity);
  const [from, to] = sens.split("-");
  const destCountry: Country = to === "Casablanca" ? "Maroc" : "Sénégal";
  const originCountry: Country = from === "Casablanca" ? "Maroc" : "Sénégal";
  // Valeur déclarée : DH au départ de Casablanca, FCFA au départ de Dakar. Les documents n'en ont pas besoin.
  const decCur = from === "Casablanca" ? "MAD" : "XOF";
  const decMax = decCur === "MAD" ? 1500 : 100000;
  const isDoc = parcelType === "documents";
  // Documents : pas de poids saisi (0,1 kg par document), prix fixe par document.
  const w = isDoc ? docWeight(Number.isInteger(qtyN) && qtyN >= 1 ? qtyN : 1) : Number(weight);
  const minW = 0.5;
  const stepW = 0.5;
  const r1 = (n: number) => Math.round(n * 10) / 10;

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
    if (!isDoc && (!weight || !(w >= minW))) e.weight = `Indiquez un poids d'au moins ${String(minW).replace(".", ",")} kg.`;
    else if (!isDoc && w > 50) e.weight = "Poids maximum : 50 kg.";
    else if (chosen && !isDoc && w > Number(chosen.kg_left)) e.weight = `Ce voyageur n'a que ${chosen.kg_left} kg disponibles.`;
    if (isDoc && chosen && !chosen.doc_price) e.parcelType = "Ce voyageur n'a pas indiqué de tarif pour les documents administratifs.";
    if (description.trim().length < 3) e.description = "Décrivez le contenu du colis.";
    const d = Number(declared);
    if (!isDoc) {
      if (declared === "" || Number.isNaN(d) || d < 0) e.declared = "Indiquez la valeur déclarée.";
      else if (d > decMax) e.declared = `Valeur déclarée : ${money(decMax, decCur)} maximum.`;
    }
    if (!isDoc && dimensions.length > 60) e.dimensions = "60 caractères maximum.";
    if (instructions.length > 300) e.instructions = "300 caractères maximum.";
    if (desiredDate && (desiredDate < today() || (chosen && desiredDate > chosen.flight_date))) {
      e.desiredDate = chosen ? "La date doit être comprise entre aujourd'hui et la date du vol." : "La date ne peut pas être passée.";
    }
    if (!agree) e.agree = "Vous devez confirmer que le colis ne contient aucun objet interdit.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }


  async function goColis(e: React.FormEvent) {
    e.preventDefault();
    if (!validateParcel()) return;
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
      const found = await searchTrips({ from, to, kg: isDoc ? null : w });
      setTrips(isDoc ? found.filter((t) => t.doc_price) : found);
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
      declared: isDoc ? 0 : Number(declared),
      parcelType,
      quantity: Number(quantity),
      dimensions: isDoc ? "" : dimensions.trim(),
      instructions: instructions.trim(),
      desiredDate,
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

  const est = chosen ? (isDoc ? (chosen.doc_price ? estimateFlat(qtyN >= 1 ? qtyN : 1, chosen.doc_price) : null) : estimate(w, chosen.price_per_kg)) : null;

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
            <>
              <h2>Trajet</h2>
              <div className="dir-pick" role="radiogroup" aria-label="Sens du trajet">
                {DIRECTIONS.map((d) => {
                  const [a, z] = d.value.split("-");
                  return (
                    <button key={d.value} type="button" role="radio" aria-checked={sens === d.value} className={sens === d.value ? "on" : ""} onClick={() => setSens(d.value)}>
                      <span>{a}</span><ArrowRight size={16} aria-hidden="true" /><span>{z}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <h2>Mon colis</h2>
          <div className="ff">
            <span className="ff-label" id="ptype-l">Type de colis</span>
            <div className="type-pick" role="radiogroup" aria-labelledby="ptype-l">
              {PARCEL_TYPES.map(([v, l]) => {
                const Ic = TYPE_ICON[v] ?? Package;
                return (
                  <button key={v} type="button" role="radio" aria-checked={parcelType === v} data-ptype={v} className={parcelType === v ? "on" : ""} onClick={() => setParcelType(v)}>
                    <Ic size={22} aria-hidden="true" /><span>{l}</span>
                  </button>
                );
              })}
            </div>
            {errors.parcelType && <span className="ff-err" role="alert">{errors.parcelType}</span>}
          </div>
          <div className="ff">
            <label htmlFor="description">Contenu du colis</label>
            <textarea id="description" name="description" rows={3} placeholder="Ex. 3 robes, 2 paires de chaussures…" value={description} onChange={(e) => setDescription(e.target.value)} aria-invalid={errors.description ? true : undefined} />
            {errors.description && <span className="ff-err" role="alert">{errors.description}</span>}
          </div>
          <div className={isDoc ? "" : "two-col"}>
            {!isDoc && <div className="ff">
              <label htmlFor="weight">Poids estimé (kg)</label>
              <div className="stepper">
                <button type="button" aria-label="Moins" onClick={() => setWeight(String(Math.max(minW, r1((Number(weight) || minW) - stepW))))}><Minus size={18} aria-hidden="true" /></button>
                <input id="weight" type="number" inputMode="decimal" min={minW} step={stepW} placeholder="0" value={weight} onChange={(e) => setWeight(e.target.value)} aria-invalid={errors.weight ? true : undefined} />
                <button type="button" aria-label="Plus" onClick={() => setWeight(String(Math.min(50, r1((Number(weight) || 0) + stepW))))}><Plus size={18} aria-hidden="true" /></button>
              </div>
              {errors.weight && <span className="ff-err" role="alert">{errors.weight}</span>}
            </div>}
            <div className="ff">
              <label htmlFor="quantity">{isDoc ? "Nombre de documents" : "Quantité"}</label>
              <div className="stepper">
                <button type="button" aria-label="Moins un" onClick={() => setQuantity(String(Math.max(1, (Number(quantity) || 1) - 1)))}><Minus size={18} aria-hidden="true" /></button>
                <input id="quantity" type="number" inputMode="numeric" min="1" max="100" value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-invalid={errors.quantity ? true : undefined} />
                <button type="button" aria-label="Plus un" onClick={() => setQuantity(String(Math.min(100, (Number(quantity) || 0) + 1)))}><Plus size={18} aria-hidden="true" /></button>
              </div>
              {errors.quantity && <span className="ff-err" role="alert">{errors.quantity}</span>}
            </div>
          </div>
          {isDoc && <div className="notice">Les documents administratifs ne sont pas facturés au kilo : le voyageur applique un prix fixe par document.</div>}
          {isDoc && chosen && chosen.doc_price ? (
            <div className="live-est" role="status">Transport estimé : <strong>{money(estimateFlat(qtyN >= 1 ? qtyN : 1, chosen.doc_price).transport, chosen.currency)}</strong> ({qtyN >= 1 ? qtyN : 1} × {money(chosen.doc_price, chosen.currency)})</div>
          ) : null}
          {!isDoc && chosen && w >= minW && w <= Number(chosen.kg_left) && (
            <div className="live-est" role="status">Transport estimé : <strong>{money(estimate(w, chosen.price_per_kg).transport, chosen.currency)}</strong> ({w} kg × {money(chosen.price_per_kg, chosen.currency)})</div>
          )}
          <h2>Détails</h2>
          {isDoc ? (
            <div className="notice">Enveloppe, casier judiciaire, extrait d&apos;acte… : pas besoin de valeur déclarée ni de dimensions.</div>
          ) : (
            <>
              <FormField id="declared" label={`Valeur déclarée (${SYMBOL[decCur]}, maximum ${money(decMax, decCur)})`} type="number" inputMode="decimal" min="0" max={decMax} value={declared} onChange={(e) => setDeclared(e.target.value)} error={errors.declared} />
              <FormField id="dimensions" label="Dimensions (facultatif)" placeholder="Ex. 40 × 30 × 20 cm" value={dimensions} onChange={(e) => setDimensions(e.target.value)} error={errors.dimensions} />
            </>
          )}
          <div className="ff">
            <label htmlFor="instructions">Instructions particulières (facultatif)</label>
            <textarea id="instructions" rows={2} placeholder="Ex. fragile, à garder au frais…" value={instructions} onChange={(e) => setInstructions(e.target.value)} aria-invalid={errors.instructions ? true : undefined} />
            {errors.instructions && <span className="ff-err" role="alert">{errors.instructions}</span>}
          </div>
          <h2>Photos et date</h2>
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
          <FormField id="desired" label="Date souhaitée (facultatif)" type="date" min={today()} max={chosen?.flight_date} value={desiredDate} onChange={(e) => setDesiredDate(e.target.value)} error={errors.desiredDate} />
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

      {step === "voyageur" && (
        <section className="stack">
          <p className="muted">Voyageurs sur {sens.replace("-", " → ")} {isDoc ? "qui acceptent les documents administratifs." : `avec au moins ${w} kg disponibles.`}</p>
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
          <div className="kv"><span className="muted">Colis</span><span>{parcelTypeLabel(parcelType)} · {quantity} × {isDoc ? "" : `· ${w} kg `}· {description.trim()}</span></div>
          {!isDoc && <div className="kv"><span className="muted">Valeur déclarée</span><span>{money(Number(declared), decCur)}</span></div>}
          {desiredDate && <div className="kv"><span className="muted">Date souhaitée</span><span>{dateFr(desiredDate)}</span></div>}
          {photos.length > 0 && <div className="kv"><span className="muted">Photos</span><span>{photos.length}</span></div>}
          <div className="notice">Pas besoin de saisir l&apos;adresse ni le destinataire maintenant : vous les renseignerez une fois qu&apos;un GP aura accepté, et vous conviendrez avec lui de la remise du colis dans la discussion.</div>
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
          <div className="kv"><span className="muted">Colis</span><span>{parcelTypeLabel(parcelType)} · {quantity} × {isDoc ? "" : `· ${w} kg `}· {description.trim()}</span></div>
          {!isDoc && <div className="kv"><span className="muted">Valeur déclarée</span><span>{money(Number(declared), decCur)}</span></div>}
          {desiredDate && <div className="kv"><span className="muted">Date souhaitée</span><span>{dateFr(desiredDate)}</span></div>}
          {photos.length > 0 && <div className="kv"><span className="muted">Photos</span><span>{photos.length}</span></div>}
          <div className="stack" style={{ gap: 6, fontSize: 14 }}>
            <div className="row"><span className="muted">{isDoc ? `Transport (${qtyN} × ${money(chosen.doc_price ?? 0, chosen.currency)})` : `Transport (${w} kg × ${money(chosen.price_per_kg, chosen.currency)})`}</span><span>{money(est.transport, chosen.currency)}</span></div>
            <div className="row"><span className="muted">Frais de service GP (10 %)</span><span>{money(est.fee, chosen.currency)}</span></div>
            <div className="row"><strong>Total estimé</strong><span className="price">{money(est.total, chosen.currency)}</span></div>
          </div>
          <div className="notice">Pas besoin de saisir l&apos;adresse ni le destinataire maintenant : vous les renseignerez une fois que le GP aura accepté, et vous conviendrez avec lui de la remise du colis dans la discussion. Sans réponse du GP sous {RESPONSE_HOURS} h, la demande est annulée automatiquement et vous pourrez choisir un autre GP.</div>
          {sendError && <div className="error" role="alert">{sendError}</div>}
          <button className="btn" onClick={send} disabled={busy}>
            {busy ? <><Loader2 size={20} className="spin" aria-hidden="true" />&nbsp;Envoi…</> : "Envoyer la demande"}
          </button>
          <span className="muted">Le paiement en ligne sera ajouté dans une prochaine version : pour l&apos;instant, la demande est envoyée au voyageur sans paiement. <a className="inline-link" href="/politique-colis" target="_blank" rel="noopener">Annulation, remise et réclamations</a>.</span>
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
