export type TikoraNotificationType =
  | "follow"
  | "like"
  | "comment"
  | "message"
  | "live_started"
  | "live_cohost_invite";

export interface TikoraNotification {
  id: string;
  recipient_user_id: string;
  actor_user_id: string | null;
  notification_type: TikoraNotificationType;
  entity_type: "profile" | "post" | "comment" | "conversation" | "live_session" | null;
  entity_id: string | null;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

export interface TikoraNotificationPreferences {
  follow_notifications: boolean;
  like_notifications: boolean;
  comment_notifications: boolean;
  message_notifications: boolean;
  live_notifications: boolean;
  cohost_notifications: boolean;
}
