import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TikoraNotificationPreferences } from "../../../../../shared/types/notifications.js";
import { DEFAULT_NOTIFICATION_PREFERENCES, getNotificationPreferences, updateNotificationPreferences } from "../../../../../modules/notifications/preferences.js";

const controls: { key: keyof TikoraNotificationPreferences; title: string; description: string }[] = [
  { key: "follow_notifications", title: "New followers", description: "When someone follows your profile." },
  { key: "like_notifications", title: "Post likes", description: "When someone likes one of your posts." },
  { key: "comment_notifications", title: "Comments", description: "When someone comments on your posts." },
  { key: "message_notifications", title: "Direct messages", description: "When a creator sends you a private message." },
  { key: "live_notifications", title: "LIVE broadcasts", description: "When a creator you follow starts a public LIVE." },
  { key: "cohost_notifications", title: "Co-host invitations", description: "When another creator invites you to co-host." }
];

export function NotificationPreferences({ client, userId }: { client: SupabaseClient; userId: string }) {
  const [preferences, setPreferences] = useState<TikoraNotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void getNotificationPreferences(client, userId).then(result => {
      if (!active) return;
      setPreferences(result.preferences);
      setNotice(result.error ?? "");
      setLoading(false);
    });
    return () => { active = false; };
  }, [client, userId]);

  async function changePreference(key: keyof TikoraNotificationPreferences, checked: boolean) {
    const previous = preferences;
    const next = { ...preferences, [key]: checked };
    setPreferences(next);
    setSaving(true);
    setNotice("");
    const result = await updateNotificationPreferences(client, userId, next);
    if (result.error) {
      setPreferences(previous);
      setNotice(result.error);
    } else {
      setNotice("Notification preferences saved.");
    }
    setSaving(false);
  }

  return <section className="notification-preferences" aria-labelledby="notification-preferences-title">
    <div className="notification-preferences-heading">
      <div><h2 id="notification-preferences-title">Notification settings</h2><p>Choose which activity can notify you.</p></div>
      {saving && <span role="status">Saving…</span>}
    </div>
    {notice && <p className="notification-preferences-notice" role="status">{notice}</p>}
    {loading ? <p className="muted">Loading your preferences…</p> : <div className="notification-preference-list">
      {controls.map(control => <label className="notification-preference" key={control.key}>
        <span><strong>{control.title}</strong><small>{control.description}</small></span>
        <input type="checkbox" checked={preferences[control.key]} disabled={saving} onChange={event => void changePreference(control.key, event.target.checked)} />
      </label>)}
    </div>}
  </section>;
}
