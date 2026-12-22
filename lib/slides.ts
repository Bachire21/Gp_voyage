import { supabase } from "@/lib/supabase";

export type Slide = {
  id: string;
  image_path: string;
  title: string;
  subtitle: string;
  cta_label: string;
  cta_href: string;
  position: number;
  active: boolean;
};

export const MAX_SLIDES = 6;
export const SLIDER_MIN = 10;
export const SLIDER_MAX = 15;
export const SLIDER_DEFAULT = 12;

export function slideUrl(path: string): string {
  return supabase().storage.from("site-media").getPublicUrl(path).data.publicUrl;
}

export function clampSeconds(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return SLIDER_DEFAULT;
  return Math.min(SLIDER_MAX, Math.max(SLIDER_MIN, Math.round(n)));
}

export async function fetchSlider(): Promise<{ slides: Slide[]; seconds: number }> {
  const sb = supabase();
  const [s, c] = await Promise.all([
    sb.from("home_slides").select("id, image_path, title, subtitle, cta_label, cta_href, position, active").order("position").order("created_at"),
    sb.from("site_settings").select("value").eq("key", "home_slider").maybeSingle(),
  ]);
  if (s.error) throw s.error;
  const v = c.data?.value as { seconds?: unknown } | null | undefined;
  return { slides: (s.data as Slide[]) ?? [], seconds: clampSeconds(v?.seconds) };
}
