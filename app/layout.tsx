import type { Metadata, Viewport } from "next";
import "./globals.css";
import AuthGate from "@/components/AuthGate";
import TabBar from "@/components/TabBar";

export const metadata: Metadata = {
  title: "GP VOYAGE",
  description: "Trouvez un voyageur GP pour envoyer votre colis entre le Maroc et le Sénégal.",
};

export const viewport: Viewport = {
  themeColor: "#0B5D3B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <AuthGate>
          <div className="shell">{children}</div>
          <TabBar />
        </AuthGate>
      </body>
    </html>
  );
}
