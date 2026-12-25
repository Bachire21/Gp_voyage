import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GP VOYAGE",
    short_name: "GP VOYAGE",
    description: "Trouvez un voyageur GP pour envoyer votre colis entre le Maroc et le Sénégal.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F3F5F4",
    theme_color: "#0B5D3B",
    lang: "fr",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
