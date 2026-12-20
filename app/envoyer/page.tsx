"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { useAuthGate } from "@/components/AuthGate";
import FormField from "@/components/FormField";
import TripCard from "@/components/TripCard";
import { dateFr, money } from "@/lib/format";
import { createRequest, estimate } from "@/lib/requests";
import { DIRECTIONS, TripRow, searchTrips } from "@/lib/trips";

type Errors = { weight?: string; description?: string; declared?: string; agree?: string };
const STEPS = ["Mon colis", "Voyageur", "Envoi"];

// Parcours « Envoyer un colis » : on décrit d'abord le colis, puis on choisit un voyageur compatible, puis on envoie la demande.
export default function EnvoyerColis() {
  const router = useRouter();
  const { user, ready } = useAuthGate();
  const [step, setStep] = useState(1);
  const [sens, setSens] = useState(DIRECTIONS[0].value);
  const [weight, setWeight] = useState("");
  const [description, setDescription] = useState("");
  const [declared, setDeclared] = useState("");
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [trips, setTrips] = useState<TripRow[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<TripRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !user) router.replace("/connexion");
  }, [ready, user, router]);

  const w = Number(weight);

  function validateParcel() {
    const e: Errors = {};
    if (!weight || !(w >= 0.5)) e.weight = "Indiquez un poids d'au moins 0,5 kg.";
    else if (w > 50) e.weight = "Poids maximum : 50 kg.";
    if (!description.trim()) e.description = "Décrivez le contenu du colis.";
    const d = Number(declared);
    if (declared === "" || Number.isNaN(d) || d < 0) e.declared = "Indiquez la valeur déclarée.";
    else if (d > 150) e.declared = "Valeur déclarée : 150 € maximum.";
    if (!agree) e.agree = "Vous devez confirmer que le colis ne contient aucun objet interdit.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function toTravelers(e: React.FormEvent) {
    e.preventDefault();
    if (!validateParcel()) return;
    const [from, to] = sens.split("-");
    setStep(2);
    setTrips(null);
    setSearchError(null);
    try {
      setTrips(await searchTrips({ from, to, kg: w }));
    } catch {
      setSearchError("Impossible de charger les voyageurs pour le moment.");
    }
  }

  async function send() {
    if (!chosen) return;
    setBusy(true);
    setSendError(null);
    try {
      router.push(`/mes-colis/${await createRequest(chosen.id, w, description.trim(), Number(declared))}`);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Envoi impossible. Réessayez.");
      setBusy(false);
    }
  }

  if (!ready || !user) return <main className="muted">Chargement…</main>;

  const est = chosen ? estimate(w, chosen.price_per_kg) : null;

  return (
    <main className="stack">
      {step === 1 ? (
        <Link href="/" className="back"><ArrowLeft size={20} aria-hidden="true" /> Accueil</Link>
      ) : (
        <button type="button" className="back" onClick={() => setStep(step - 1)} style={{ background: "none", border: 0, cursor: "pointer", padding: 0 }}>
          <ArrowLeft size={20} aria-hidden="true" /> Retour
        </button>
      )}
      <h1>Envoyer un colis</h1>

      <ol className="steps" aria-label="Progression">
        {STEPS.map((label, i) => (
          <li key={label} data-state={i + 1 < step ? "done" : i + 1 === step ? "current" : "todo"} aria-current={i + 1 === step ? "step" : undefined}>
            <span className="steps-dot">{i + 1 < step ? <Check size={14} aria-hidden="true" /> : i + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      {step === 1 && (
        <form className="card stack form-card" onSubmit={toTravelers} noValidate>
          <div className="ff">
            <label htmlFor="sens">Sens du trajet</label>
            <select id="sens" value={sens} onChange={(e) => setSens(e.target.value)}>
              {DIRECTIONS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </div>
          <FormField id="weight" label="Poids estimé (kg)" type="number" inputMode="decimal" min="0.5" step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} error={errors.weight} />
          <div className="ff">
            <label htmlFor="description">Contenu du colis</label>
            <textarea id="description" name="description" rows={3} placeholder="Ex. vêtements, produits de beauté…" value={description} onChange={(e) => setDescription(e.target.value)} aria-invalid={errors.description ? true : undefined} />
            {errors.description && <span className="ff-err" role="alert">{errors.description}</span>}
          </div>
          <FormField id="declared" label="Valeur déclarée (€, maximum 150)" type="number" inputMode="decimal" min="0" max="150" value={declared} onChange={(e) => setDeclared(e.target.value)} error={errors.declared} />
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
          <button className="btn">Choisir un voyageur</button>
        </form>
      )}

      {step === 2 && (
        <section className="stack">
          <p className="muted">Voyageurs sur {sens.replace("-", " → ")} avec au moins {w} kg disponibles.</p>
          {searchError && <div className="error" role="alert">{searchError}</div>}
          {!searchError && trips === null && <span className="muted">Chargement…</span>}
          {trips?.length === 0 && (
            <div className="notice">
              Aucun voyageur disponible pour ce colis pour le moment.
              <button type="button" className="inline-link" style={{ background: "none", border: 0, cursor: "pointer", marginLeft: 6 }} onClick={() => setStep(1)}>Modifier mon colis</button>
            </div>
          )}
          {trips?.map((t) => (
            <TripCard key={t.id} trip={t} onSelect={() => { setChosen(t); setSendError(null); setStep(3); }} />
          ))}
        </section>
      )}

      {step === 3 && chosen && est && (
        <section className="card stack">
          <h2>Récapitulatif</h2>
          <div className="kv"><span className="muted">Voyageur</span><strong>{chosen.profiles?.full_name ?? "Voyageur"}</strong></div>
          <div className="kv"><span className="muted">Trajet</span><span>{chosen.from_city} → {chosen.to_city}</span></div>
          <div className="kv"><span className="muted">Date du vol</span><span>{dateFr(chosen.flight_date)}</span></div>
          <div className="kv"><span className="muted">Colis</span><span>{w} kg · {description.trim()}</span></div>
          <div className="kv"><span className="muted">Valeur déclarée</span><span>{money(Number(declared), "EUR")}</span></div>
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
