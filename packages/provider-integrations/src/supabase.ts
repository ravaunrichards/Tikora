import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";

// Browser/mobile clients must use only the publishable key and enforce RLS.
export function createSupabasePublicClient() {
  return createClient(config.supabase.url(), config.supabase.publishableKey(), {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

// Server-only client. Never import this module into browser or mobile bundles.
export function createSupabaseAdminClient() {
  return createClient(config.supabase.url(), config.supabase.secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
