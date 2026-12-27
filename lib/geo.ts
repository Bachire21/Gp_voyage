// Adresses sur carte : OpenStreetMap / Nominatim (gratuit, sans clé). Appels déclenchés uniquement par un clic de l'utilisateur.
export type Place = { label: string; city: string; lat: number; lng: number; country: string };

const BASE = "https://nominatim.openstreetmap.org";
type Raw = { display_name?: string; lat?: string; lon?: string; address?: Record<string, string> };

function toPlace(r: Raw): Place | null {
  const lat = Number(r.lat), lng = Number(r.lon);
  if (!r.display_name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const a = r.address ?? {};
  const city = a.city || a.town || a.village || a.municipality || a.county || a.state || "";
  const road = [a.house_number, a.road || a.pedestrian || a.neighbourhood].filter(Boolean).join(" ");
  const area = a.suburb || a.neighbourhood || "";
  const short = [road, area !== road ? area : "", city].filter(Boolean).join(", ");
  return { label: short.length >= 3 ? short : r.display_name.split(",").slice(0, 3).join(",").trim(), city, lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, country: (a.country_code ?? "").toLowerCase() };
}

async function get(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Service de cartes indisponible. Écrivez l'adresse à la main.");
  return res.json();
}

// Position exacte de l'appareil (autorisation du navigateur demandée à ce moment-là).
export function currentPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject(new Error("La localisation n'est pas disponible sur cet appareil. Écrivez l'adresse à la main."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(new Error(e.code === 1 ? "Localisation refusée. Autorisez-la dans le navigateur, ou écrivez l'adresse à la main." : "Position introuvable. Réessayez ou écrivez l'adresse à la main.")),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

export async function reverse(lat: number, lng: number): Promise<Place> {
  const j = (await get(`${BASE}/reverse?format=jsonv2&addressdetails=1&accept-language=fr&zoom=18&lat=${lat}&lon=${lng}`)) as Raw;
  const p = toPlace({ ...j, lat: String(lat), lon: String(lng) });
  if (!p) throw new Error("Adresse introuvable pour cette position. Écrivez-la à la main.");
  return p;
}

export async function search(q: string, countryCode: "ma" | "sn"): Promise<Place[]> {
  const j = (await get(`${BASE}/search?format=jsonv2&addressdetails=1&accept-language=fr&limit=5&countrycodes=${countryCode}&q=${encodeURIComponent(q)}`)) as Raw[];
  return (Array.isArray(j) ? j : []).map(toPlace).filter((x): x is Place => !!x);
}

export const mapLink = (lat: number, lng: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;
