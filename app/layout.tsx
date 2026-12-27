import type { Metadata, Viewport } from "next";
import "./globals.css";
import AuthGate from "@/components/AuthGate";
import Frame from "@/components/Frame";
import PrefsProvider from "@/components/Prefs";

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
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* Thème appliqué avant l'affichage (pas de flash blanc en mode sombre) */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("gpv-theme");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}` }} />
      </head>
      <body>
        <PrefsProvider>
          <AuthGate>
            <Frame>{children}</Frame>
          </AuthGate>
        </PrefsProvider>
      </body>
    </html>
  );
}
