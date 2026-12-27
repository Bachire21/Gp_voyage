"use client";

import Link from "next/link";
import { Plane } from "lucide-react";
import Header from "@/components/Header";
import QuickAccess from "@/components/QuickAccess";
import Feed from "@/components/Feed";
import HeroBanner from "@/components/HeroBanner";
import HomeSearch from "@/components/HomeSearch";
import EventBanner from "@/components/EventBanner";
import { tr } from "@/lib/i18n";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <EventBanner audience="client" />
        <HeroBanner />
        <HomeSearch />
        <QuickAccess />
        <Feed />
        <Link href="/publier" className="text-link">
          <Plane size={18} aria-hidden="true" />
          {tr("Vous voyagez bientôt ? Publier un trajet")}
        </Link>
      </main>
    </>
  );
}
