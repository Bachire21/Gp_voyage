"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import TabBar from "@/components/TabBar";
import NoticeBar from "@/components/NoticeBar";
import { useSpace } from "@/lib/useSpace";

// Cadre commun : l'espace Administration a sa propre mise en page (sans barre du bas, pleine largeur).
// Les espaces Client et Travailleur GP sont séparés : chacun est renvoyé vers le sien.
export default function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { space, known } = useSpace();
  const admin = pathname.startsWith("/admin");
  const bare = admin || pathname === "/connexion" || pathname === "/gp/connexion"; // écrans plein cadre sans barre du bas

  useEffect(() => {
    if (!known) return;
    if (space === "gp" && (pathname === "/" || pathname === "/envoyer" || pathname === "/mes-colis")) router.replace(pathname === "/" ? "/gp" : "/missions");
    const gpLogin = pathname === "/gp/connexion";
    if ((gpLogin || (pathname === "/connexion" && window.location.search.includes("espace=gp"))) && space === "gp") router.replace("/gp");
    else if (!gpLogin && space !== "gp" && (pathname === "/gp" || pathname.startsWith("/gp/"))) router.replace(space === "visitor" ? "/connexion?espace=gp" : "/");
  }, [known, space, pathname, router]);

  return (
    <>
      {!admin && <NoticeBar />}
      <div className={bare ? "shell admin-frame" : "shell"}>{children}</div>
      {!bare && pathname !== "/gp/connexion" && !pathname.startsWith("/messages/") && <TabBar />}
    </>
  );
}
