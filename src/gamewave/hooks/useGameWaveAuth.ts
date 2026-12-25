import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { gameWaveSupabase } from "../lib/supabase";

export function useGameWaveAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(gameWaveSupabase));

  useEffect(() => {
    if (!gameWaveSupabase) {
      setLoading(false);
      return;
    }
    let active = true;
    gameWaveSupabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (!error) setSession(data.session);
      setLoading(false);
    });
    const { data } = gameWaveSupabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return { session, loading, configured: Boolean(gameWaveSupabase) };
}