export const COUNTRIES = ["Maroc", "Sénégal"] as const;
export type Country = (typeof COUNTRIES)[number];
export const DIAL: Record<Country, string> = { Maroc: "+212", Sénégal: "+221" };
export const CITY_SUGGESTIONS = [
  "Casablanca", "Rabat", "Marrakech", "Tanger", "Fès", "Agadir", "Dakhla", "Laâyoune",
  "Dakar", "Thiès", "Saint-Louis", "Touba", "Kaolack", "Ziguinchor", "Mbour",
];

export const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

export function normalizePhone(raw: string, country: Country) {
  let s = raw.replace(/[\s.\-()]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  if (s.startsWith("+")) return s;
  if (s.startsWith("0")) return DIAL[country] + s.slice(1);
  return DIAL[country] + s;
}

export const phoneOk = (normalized: string) => /^\+(212|221)\d{9}$/.test(normalized);

export function nameError(v: string, label: string) {
  const s = v.trim();
  if (!s) return `${label} obligatoire.`;
  if (s.length > 60) return `${label} : 60 caractères maximum.`;
  if (!/^\p{L}[\p{L}\s'’.-]*$/u.test(s)) return `${label} : lettres uniquement.`;
  return null;
}

export function passwordChecks(p: string) {
  return {
    len: p.length >= 8,
    lower: /[a-zà-ÿ]/.test(p),
    upper: /[A-ZÀ-Ý]/.test(p),
    digit: /\d/.test(p),
  };
}

export function passwordStrength(p: string): { score: number; label: string } {
  const c = passwordChecks(p);
  let score = Object.values(c).filter(Boolean).length;
  if (p.length >= 12 && score === 4) score = 5;
  if (!p) return { score: 0, label: "" };
  return { score, label: score <= 2 ? "Faible" : score === 3 ? "Moyen" : score === 4 ? "Bon" : "Très bon" };
}

export const passwordOk = (p: string) => Object.values(passwordChecks(p)).every(Boolean);

// Extension sûre pour un nom de fichier du stockage privé (lettres/chiffres seulement).
export function docExt(f: File): string {
  const e = (f.name.split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return e && e.length <= 5 ? e : f.type === "application/pdf" ? "pdf" : "jpg";
}
export const DOC_MAX = 8 * 1024 * 1024;
export function docError(f: File | null, required: boolean, label: string): string | null {
  if (!f) return required ? `${label} obligatoire.` : null;
  if (f.size > DOC_MAX) return `${label} : 8 Mo maximum.`;
  if (!(f.type.startsWith("image/") || f.type === "application/pdf")) return `${label} : image ou PDF uniquement.`;
  return null;
}
