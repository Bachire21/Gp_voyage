import type { Metadata, Viewport } from "next";
import "./globals.css";
import TabBar from "@/components/TabBar";

export const metadata: Metadata = {
  title: "GP Sénégal Maroc",
  description: "Envoyez un colis avec un voyageur vérifié entre Dakar et Casablanca.",
};

export const viewport: Viewport = {
  themeColor: "#0B5D3B",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <div className="shell">{children}</div>
        <TabBar />
      </body>
    </html>
  );
}
