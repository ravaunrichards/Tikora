import type { SupabaseClient } from "@supabase/supabase-js";
import type { TikoraNotificationPreferences } from "../../shared/types/notifications.js";

export const DEFAULT_NOTIFICATION_PREFERENCES: TikoraNotificationPreferences = {
  follow_notifications: true,
  like_notifications: true,
  comment_notifications: true,
  message_notifications: true,
  live_notifications: true,
  cohost_notifications: true
};

export async function getNotificationPreferences(client: SupabaseClient, userId: string) {
  const { data, error } = await client.from("notification_preferences")
    .select("follow_notifications,like_notifications,comment_notifications,message_notifications,live_notifications,cohost_notifications")
    .eq("user_id", userId).maybeSingle();
  return {
    preferences: { ...DEFAULT_NOTIFICATION_PREFERENCES, ...(data ?? {}) } as TikoraNotificationPreferences,
    error: error?.message ?? null
  };
}

export async function updateNotificationPreferences(
  client: SupabaseClient,
  userId: string,
  preferences: TikoraNotificationPreferences
) {
  const { error } = await client.from("notification_preferences")
    .upsert({ user_id: userId, ...preferences, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  return { error: error?.message ?? null };
}
