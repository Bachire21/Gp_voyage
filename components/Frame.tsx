"use client";

import { usePathname } from "next/navigation";
import TabBar from "@/components/TabBar";

// Cadre commun : l'espace Administration a sa propre mise en page (sans barre du bas, pleine largeur).
export default function Frame({ children }: { children: React.ReactNode }) {
  const admin = usePathname().startsWith("/admin");
  return (
    <>
      <div className={admin ? "shell admin-frame" : "shell"}>{children}</div>
      {!admin && <TabBar />}
    </>
  );
}
