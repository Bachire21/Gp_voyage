// Contenu des QR codes de remise : « gpv:<p|d>:<id de la demande>:<code à 6 chiffres> ».
//  p = prise en charge (client -> GP), d = livraison (GP -> destinataire).
// Le QR ne contient que le code et l'identifiant du colis ; le serveur vérifie toujours le code (5 essais, puis blocage).
export type QrKind = "p" | "d";

export const buildQr = (kind: QrKind, requestId: string, code: string) => `gpv:${kind}:${requestId}:${code}`;

export type QrParsed = { ok: true; kind: QrKind; requestId: string; code: string } | { ok: false; error: string };

export function parseQr(text: string): QrParsed {
  const m = /^gpv:([pd]):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):(\d{6})$/i.exec(text.trim());
  if (!m) return { ok: false, error: "Ce QR code n'est pas un code GP VOYAGE." };
  return { ok: true, kind: m[1] as QrKind, requestId: m[2].toLowerCase(), code: m[3] };
}

// Vérifie qu'un QR scanné correspond bien à ce colis et à cette remise avant d'envoyer le code au serveur.
export function codeFromScan(text: string, expectKind: QrKind, requestId: string): { code?: string; error?: string } {
  const r = parseQr(text);
  if (!r.ok) return { error: r.error };
  if (r.requestId !== requestId.toLowerCase()) return { error: "Ce QR code correspond à un autre colis." };
  if (r.kind !== expectKind) return { error: expectKind === "p" ? "Ce QR est un code de livraison, pas de prise en charge." : "Ce QR est un code de prise en charge, pas de livraison." };
  return { code: r.code };
}
