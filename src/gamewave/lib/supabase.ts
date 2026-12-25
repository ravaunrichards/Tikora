import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type GameWaveMode = "standalone" | "tikora";

const requestedMode = import.meta.env.VITE_GAMEWAVE_MODE?.trim().toLowerCase();
export let gameWaveMode: GameWaveMode = requestedMode === "tikora" ? "tikora" : "standalone";

// Standalone mode resolves GameWave's own development project.
// Integrated mode is runtime-bound to the host TIKORA singleton before rendering.
export let gameWaveSupabaseUrl = gameWaveMode === "tikora"
  ? import.meta.env.VITE_SUPABASE_URL?.trim()
  : import.meta.env.VITE_GAMEWAVE_SUPABASE_URL?.trim();

export let gameWaveAnonKey = gameWaveMode === "tikora"
  ? (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim()
  : import.meta.env.VITE_GAMEWAVE_SUPABASE_ANON_KEY?.trim();

// Never create a second auth client in integrated mode. Standalone mode may
// create its dedicated client from its own public, non-secret placeholders.
export let gameWaveSupabase: SupabaseClient | null = gameWaveMode === "standalone" && gameWaveSupabaseUrl && gameWaveAnonKey
  ? createClient(gameWaveSupabaseUrl, gameWaveAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
  : null;

/** Bind GameWave to TIKORA's already-authenticated Supabase singleton. */
export function bindTikoraSupabaseClient(client: SupabaseClient): void {
  gameWaveMode = "tikora";
  gameWaveSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
  gameWaveAnonKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim();
  gameWaveSupabase = client;
}

export function getGameWaveSupabase(): SupabaseClient | null {
  return gameWaveSupabase;
}

export function isGameWaveBackendConfigured(): boolean {
  return Boolean(gameWaveSupabase);
}
