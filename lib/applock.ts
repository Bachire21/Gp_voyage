// Verrouillage de l'appli par empreinte / visage / code du téléphone (WebAuthn, authentificateur de l'appareil).
// Sécurité locale : protège l'accès à l'appli déjà connectée sur CET appareil. Ce n'est pas une connexion sans mot de passe,
// et rien n'est envoyé au serveur. Le secret biométrique ne quitte jamais le téléphone.
import { currentSlot } from "@/lib/supabase";

const KEY = () => `gpv-lock-${currentSlot()}`;
const OK = () => `gpv-unlocked-${currentSlot()}`;
const HIDDEN = () => `gpv-hidden-${currentSlot()}`;
export const RELOCK_AFTER_MS = 2 * 60 * 1000;

type Stored = { uid: string; cred: string };

const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const rnd = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export async function lockSupported(): Promise<boolean> {
  try {
    if (typeof window === "undefined" || !window.isSecureContext || !window.PublicKeyCredential) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch { return false; }
}

export function getLock(): Stored | null {
  try { const v = localStorage.getItem(KEY()); return v ? (JSON.parse(v) as Stored) : null; } catch { return null; }
}
export const isUnlocked = () => { try { return sessionStorage.getItem(OK()) === "1"; } catch { return true; } };
export function markUnlocked() { try { sessionStorage.setItem(OK(), "1"); sessionStorage.removeItem(HIDDEN()); } catch { /* ignore */ } }
export function markHidden() { try { sessionStorage.setItem(HIDDEN(), String(Date.now())); } catch { /* ignore */ } }
/** Verrouille à nouveau si l'appli est restée en arrière-plan plus de RELOCK_AFTER_MS. */
export function relockIfAway() {
  try {
    const t = Number(sessionStorage.getItem(HIDDEN()) ?? 0);
    if (t && Date.now() - t > RELOCK_AFTER_MS) { sessionStorage.removeItem(OK()); return true; }
  } catch { /* ignore */ }
  return false;
}
export function disableLock() { try { localStorage.removeItem(KEY()); sessionStorage.removeItem(OK()); } catch { /* ignore */ } }

/** Active le verrouillage : demande l'empreinte une fois pour créer la clé de l'appareil. Doit être appelé depuis un clic. */
export async function enableLock(uid: string, label: string): Promise<void> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: rnd(32),
      rp: { name: "SAMA-GP" },
      user: { id: new TextEncoder().encode(uid).slice(0, 64), name: label || "compte", displayName: label || "Compte SAMA-GP" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: 30000,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error("annule");
  localStorage.setItem(KEY(), JSON.stringify({ uid, cred: b64(cred.rawId) } satisfies Stored));
  markUnlocked();
}

/** Demande l'empreinte (ou le code du téléphone). Renvoie true si l'utilisateur est reconnu par l'appareil. */
export async function unlock(): Promise<boolean> {
  const s = getLock();
  if (!s) return true;
  try {
    const ask = navigator.credentials.get({
      publicKey: {
        challenge: rnd(32),
        allowCredentials: [{ type: "public-key", id: unb64(s.cred), transports: ["internal"] }],
        userVerification: "required",
        timeout: 15000,
      },
    });
    // Si le téléphone ne répond jamais, on rend la main au bout de 16 s pour que le bouton redevienne utilisable.
    const r = await Promise.race([ask, new Promise<null>((res) => setTimeout(() => res(null), 16000))]);
    if (!r) return false;
    markUnlocked();
    return true;
  } catch (e) { return false; }
}
