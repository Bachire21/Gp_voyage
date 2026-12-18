export const SYMBOL: Record<string, string> = { EUR: "€", XOF: "FCFA", MAD: "MAD" };

export function money(n: number | string, currency: string) {
  const v = Number(n);
  const s = v.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${s} ${SYMBOL[currency] ?? currency}`;
}

export function dateFr(d: string) {
  return new Date(d).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export const STATUS_LABEL: Record<string, string> = {
  pending: "En attente de réponse",
  accepted: "Acceptée",
  refused: "Refusée",
  cancelled: "Annulée",
  paid: "Payée, fonds bloqués",
  handed_over: "Colis remis au voyageur",
  delivered: "Livrée",
  closed: "Clôturée",
  disputed: "Litige en cours",
};
