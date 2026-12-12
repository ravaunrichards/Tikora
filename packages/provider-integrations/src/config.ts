export type ProviderName =
  | "supabase" | "livekit" | "paypal" | "stripe" | "google" | "apple"
  | "maps" | "email" | "sms" | "push" | "objectStorage" | "ai" | "render";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function optional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
}

export const config = {
  supabase: {
    url: () => required("SUPABASE_URL"),
    publishableKey: () => required("SUPABASE_PUBLISHABLE_KEY"),
    secretKey: () => required("SUPABASE_SECRET_KEY")
  },
  livekit: {
    url: () => required("LIVEKIT_URL"),
    apiKey: () => required("LIVEKIT_API_KEY"),
    apiSecret: () => required("LIVEKIT_API_SECRET")
  },
  paypal: {
    environment: () => process.env.PAYPAL_ENVIRONMENT === "live" ? "live" as const : "sandbox" as const,
    clientId: () => required("PAYPAL_CLIENT_ID"),
    clientSecret: () => required("PAYPAL_CLIENT_SECRET"),
    webhookId: () => required("PAYPAL_WEBHOOK_ID")
  },
  stripe: {
    secretKey: () => required("STRIPE_SECRET_KEY"),
    webhookSecret: () => required("STRIPE_WEBHOOK_SECRET")
  }
};

export function providerReadiness(): Record<ProviderName, boolean> {
  const has = (...keys: string[]) => keys.every((key) => Boolean(optional(key)));
  return {
    supabase: has("SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"),
    livekit: has("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"),
    paypal: has("PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET"),
    stripe: has("STRIPE_SECRET_KEY"),
    google: has("GOOGLE_OAUTH_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_SECRET"),
    apple: has("APPLE_SERVICE_ID", "APPLE_TEAM_ID", "APPLE_KEY_ID", "APPLE_PRIVATE_KEY"),
    maps: has("GOOGLE_MAPS_API_KEY"),
    email: has("EMAIL_PROVIDER", "EMAIL_API_KEY"),
    sms: has("SMS_PROVIDER", "SMS_API_KEY"),
    push: has("PUSH_PROVIDER", "PUSH_API_KEY"),
    objectStorage: has("OBJECT_STORAGE_PROVIDER", "OBJECT_STORAGE_ENDPOINT", "OBJECT_STORAGE_ACCESS_KEY", "OBJECT_STORAGE_SECRET_KEY"),
    ai: has("AI_PROVIDER", "AI_PROVIDER_API_KEY"),
    render: has("RENDER_DEPLOY_HOOK_URL")
  };
}
