import Link from "next/link";
import { Plane } from "lucide-react";
import Header from "@/components/Header";
import QuickAccess from "@/components/QuickAccess";
import Feed from "@/components/Feed";
import HeroBanner from "@/components/HeroBanner";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <HeroBanner />
        <QuickAccess />
        <Feed />
        <Link href="/publier" className="text-link">
          <Plane size={18} aria-hidden="true" />
          Vous voyagez bientôt ? Publier un trajet
        </Link>
      </main>
    </>
  );
}
