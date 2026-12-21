"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import TabBar from "@/components/TabBar";
import { useSpace } from "@/lib/useSpace";

// Cadre commun : l'espace Administration a sa propre mise en page (sans barre du bas, pleine largeur).
// Les espaces Client et Travailleur GP sont séparés : chacun est renvoyé vers le sien.
export default function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { space, known } = useSpace();
  const admin = pathname.startsWith("/admin");

  useEffect(() => {
    if (!known) return;
    if (space === "gp" && (pathname === "/" || pathname === "/envoyer" || pathname === "/mes-colis")) router.replace(pathname === "/" ? "/gp" : "/missions");
    if (space !== "gp" && pathname.startsWith("/gp")) router.replace(space === "visitor" ? "/connexion" : "/");
  }, [known, space, pathname, router]);

  return (
    <>
      <div className={admin ? "shell admin-frame" : "shell"}>{children}</div>
      {!admin && <TabBar />}
    </>
  );
}
