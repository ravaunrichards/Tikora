export type {
  TikoraNotification,
  TikoraNotificationType,
  TikoraNotificationPreferences
} from "../../shared/types/notifications.js";

export const NOTIFICATION_EVENT_LABELS = {
  follow: "started following you",
  like: "liked one of your posts",
  comment: "commented on your post",
  message: "sent you a message",
  live_started: "started a LIVE broadcast",
  live_cohost_invite: "invited you to co-host a LIVE"
} as const;
