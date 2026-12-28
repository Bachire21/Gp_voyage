import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SAMA-GP",
    short_name: "SAMA-GP",
    description: "Trouvez un voyageur GP pour envoyer votre colis entre le Maroc et le Sénégal.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F3F5F4",
    theme_color: "#0B5D3B",
    lang: "fr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
