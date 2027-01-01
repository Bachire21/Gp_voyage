"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import AuthPrompt from "@/components/AuthPrompt";
import AppLock from "@/components/AppLock";

type GateContext = {
  user: User | null;
  ready: boolean;
  /** Renvoie true si l'utilisateur est connecté. Sinon ouvre la fenêtre de connexion et renvoie false. */
  guard: (reason: string) => Promise<boolean>;
};

const Ctx = createContext<GateContext>({ user: null, ready: false, guard: async () => false });

export const useAuthGate = () => useContext(Ctx);

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [reason, setReason] = useState<string | null>(null);

  useEffect(() => {
    const sb = supabase();
    let active = true;
    (async () => {
      let current: User | null = null;
      try {
        const { data } = await sb.auth.getSession();
        current = data.session?.user ?? null;
      } catch {
        current = null;
      }
      if (!active) return;
      setUser(current);
      setReady(true);
    })();
    const { data: sub } = sb.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const guard = useCallback(async (why: string) => {
    try {
      const { data } = await supabase().auth.getSession();
      if (data.session) return true;
    } catch {
      /* session illisible : on la considère absente */
    }
    setReason(why);
    return false;
  }, []);

  const close = useCallback(() => setReason(null), []);

  return (
    <Ctx.Provider value={{ user, ready, guard }}>
      {children}
      <AppLock uid={user?.id} />
      {reason && <AuthPrompt reason={reason} onClose={close} />}
    </Ctx.Provider>
  );
}
