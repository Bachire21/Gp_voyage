import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GP Sénégal Maroc",
    short_name: "GP",
    description: "Envoyez un colis avec un voyageur vérifié entre Dakar et Casablanca.",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF7F0",
    theme_color: "#0B5D3B",
    lang: "fr",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
