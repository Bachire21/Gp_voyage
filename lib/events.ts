import { supabase } from "@/lib/supabase";

export type AppEvent = {
  id: string; title: string; message: string; kind: "event" | "info" | "alert"; emoji: string | null; link_url: string | null;
  audience: "all" | "client" | "gp"; starts_at: string; ends_at: string; active: boolean;
};
export type PublicSettings = { support_email?: string; support_phone?: string; support_whatsapp?: string; notice_message?: string };

// Événements en cours pour un public donné. Le serveur ne renvoie déjà que les actifs et en cours ; on refiltre ici (l'admin lit tout).
export async function fetchEvents(audience: "client" | "gp" | "visitor"): Promise<AppEvent[]> {
  const { data, error } = await supabase().from("app_events").select("id, title, message, kind, emoji, link_url, audience, starts_at, ends_at, active").order("starts_at", { ascending: false });
  if (error || !Array.isArray(data)) return [];
  const now = Date.now();
  return (data as AppEvent[]).filter((e) => e.active && new Date(e.starts_at).getTime() <= now && new Date(e.ends_at).getTime() >= now && (e.audience === "all" || e.audience === audience));
}

export async function fetchPublicSettings(): Promise<PublicSettings> {
  try {
    const { data, error } = await supabase().rpc("public_settings");
    return !error && data && typeof data === "object" && !Array.isArray(data) ? (data as PublicSettings) : {};
  } catch { return {}; }
}

// Modèles d'événements fréquents : texte seulement. Les fêtes religieuses changent de date chaque année : l'administrateur choisit les dates.
export const EVENT_TEMPLATES: { label: string; emoji: string; title: string; message: string }[] = [
  { label: "Annonce / nouveauté", emoji: "📣", title: "Nouveauté sur SAMA-GP", message: "Décrivez ici la nouveauté en une ou deux phrases." },
  { label: "Bienvenue", emoji: "✈️", title: "Bienvenue sur SAMA-GP", message: "Envoyez vos colis entre le Maroc et le Sénégal avec un voyageur GP. Le tarif est annoncé à l'avance et réglé directement avec le voyageur." },
  { label: "Noël", emoji: "🎄", title: "Joyeux Noël !", message: "SAMA-GP vous souhaite un joyeux Noël. Envoyez vos cadeaux à vos proches par un voyageur GP de confiance." },
  { label: "Nouvel An", emoji: "🎆", title: "Bonne année !", message: "Toute l'équipe SAMA-GP vous souhaite une bonne et heureuse année." },
  { label: "Magal de Touba", emoji: "🕌", title: "Grand Magal de Touba", message: "Bon Magal à tous les pèlerins. Pensez à publier ou réserver votre trajet tôt : la demande est forte." },
  { label: "Tabaski (Aïd el-Kébir)", emoji: "🐑", title: "Bonne fête de Tabaski", message: "Que cette fête vous apporte paix et joie. Anticipez vos envois de colis pour vos familles." },
  { label: "Korité (Aïd el-Fitr)", emoji: "🌙", title: "Bonne fête de Korité", message: "Bonne fête de fin de Ramadan à toutes et à tous." },
  { label: "Ramadan", emoji: "🌙", title: "Ramadan Moubarak", message: "Ramadan Moubarak. Bon courage à toutes celles et ceux qui jeûnent." },
  { label: "Gamou", emoji: "🕋", title: "Bon Gamou", message: "Bon Gamou à tous. Les trajets peuvent se remplir vite : réservez à l'avance." },
  { label: "Fête de l'indépendance (Sénégal)", emoji: "🇸🇳", title: "Bonne fête de l'indépendance", message: "Bonne fête de l'indépendance du Sénégal (4 avril)." },
  { label: "Fête du Trône (Maroc)", emoji: "🇲🇦", title: "Bonne fête du Trône", message: "Bonne fête du Trône au Maroc (30 juillet)." },
  { label: "Vacances d'été", emoji: "☀️", title: "Les voyageurs rentrent : c'est la saison !", message: "Beaucoup de GP voyagent cet été entre le Maroc et le Sénégal. Trouvez le vôtre dès maintenant." },
];
