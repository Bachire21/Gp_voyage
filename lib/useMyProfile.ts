"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuthGate } from "@/components/AuthGate";

export type MyProfile = {
  id: string;
  full_name: string;
  role: string;
  account_type: string;
  verification: string;
  avatar_path: string | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  rating_avg: number | null;
  deliveries_count: number;
};

export type MyPrivate = {
  phone: string | null;
  first_name: string | null;
  last_name: string | null;
  country: string | null;
  city: string | null;
  notif_enabled: boolean;
  notif_parcels: boolean;
  notif_bookings: boolean;
  show_location: boolean;
  show_member_since: boolean;
};

const PROFILE_COLS = "id, full_name, role, account_type, verification, avatar_path, avatar_url, bio, created_at, rating_avg, deliveries_count";
const PRIVATE_COLS = "phone, first_name, last_name, country, city, notif_enabled, notif_parcels, notif_bookings, show_location, show_member_since";

// Charge le profil de la personne connectée. Redirige vers la connexion si personne n'est connecté.
export function useMyProfile() {
  const router = useRouter();
  const { user, ready } = useAuthGate();
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [priv, setPriv] = useState<MyPrivate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const uid = user?.id ?? null;

  const reload = useCallback(async () => {
    if (!uid) return;
    const sb = supabase();
    const [p, pp] = await Promise.all([
      sb.from("profiles").select(PROFILE_COLS).eq("id", uid).maybeSingle(),
      sb.from("profile_private").select(PRIVATE_COLS).eq("user_id", uid).maybeSingle(),
    ]);
    if (p.error || !p.data) {
      setError("Impossible de charger votre profil pour le moment.");
    } else {
      setError(null);
      setProfile(p.data as MyProfile);
      setPriv((pp.data as MyPrivate | null) ?? null);
    }
    setLoading(false);
  }, [uid]);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace("/connexion");
      return;
    }
    reload();
  }, [ready, user, router, reload]);

  return { user, profile, priv, error, loading: loading || !ready, reload };
}
