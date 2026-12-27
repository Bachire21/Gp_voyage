import { tr, getCurrentLang } from "@/lib/i18n";
const LOC = { fr: "fr-FR", en: "en-GB", ar: "ar-MA" } as const;
export const SYMBOL: Record<string, string> = { EUR: "€", XOF: "FCFA", MAD: "DH" };

export function money(n: number | string, currency: string) {
  const v = Number(n);
  const s = v.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${s} ${SYMBOL[currency] ?? currency}`;
}

export function dateFr(d: string) {
  return new Date(d).toLocaleDateString(LOC[getCurrentLang()], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const STATUS_FR: Record<string, string> = {
  pending: "En attente de réponse",
  awaiting_gp: "En attente d'un GP",
  proposals_received: "Propositions reçues",
  accepted: "Acceptée",
  refused: "Refusée",
  cancelled: "Annulée",
  paid: "Payée",
  handed_over: "Colis remis au voyageur",
  picked_up: "Colis récupéré par le GP",
  in_transit: "En cours de transport",
  arrived: "Arrivé à destination",
  delivered: "Livrée",
  closed: "Clôturée",
  disputed: "Incident signalé",
};

// Lu dans la langue active au moment du rendu.
export const STATUS_LABEL: Record<string, string> = new Proxy(STATUS_FR, { get: (t, k: string) => (k in t ? tr(t[k]) : undefined) });

export function ago(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return "À l'instant";
  if (min < 60) return `Il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `Il y a ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "Hier" : `Il y a ${d} jours`;
}
