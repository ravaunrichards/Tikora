import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type NotificationRow = {
  id: string;
  actor_user_id: string | null;
  notification_type: "follow" | "like" | "comment" | "message" | "live_started" | "live_cohost_invite";
  entity_type: string | null;
  entity_id: string | null;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};
type ActorProfile = { id: string; username: string; display_name: string };

const descriptions: Record<NotificationRow["notification_type"], string> = {
  follow: "started following you",
  like: "liked one of your posts",
  comment: "commented on your post",
  message: "sent you a message",
  live_started: "started a LIVE broadcast",
  live_cohost_invite: "invited you to co-host a LIVE"
};

export function NotificationPanel({ client, userId }: { client: SupabaseClient; userId: string }) {
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [actors, setActors] = useState<Record<string, ActorProfile>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: queryError } = await client.from("notifications")
      .select("id,actor_user_id,notification_type,entity_type,entity_id,payload,read_at,created_at")
      .eq("recipient_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as NotificationRow[];
    setItems(rows);
    const actorIds = [...new Set(rows.map(item => item.actor_user_id).filter((id): id is string => Boolean(id)))];
    if (!actorIds.length) setActors({});
    else {
      const { data: profiles, error: profileError } = await client.from("profiles")
        .select("id,username,display_name").in("id", actorIds);
      if (profileError) setError(profileError.message);
      else setActors(Object.fromEntries(((profiles ?? []) as ActorProfile[]).map(profile => [profile.id, profile])));
    }
    setLoading(false);
  }, [client, userId]);

  useEffect(() => {
    void load();
    const channel = client.channel(`tikora-notifications-${userId}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: `recipient_user_id=eq.${userId}`
      }, () => { void load(); })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [client, userId, load]);

  async function markRead(id: string) {
    setBusy(true);
    const { error: updateError } = await client.from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id).eq("recipient_user_id", userId).is("read_at", null);
    if (updateError) setError(updateError.message);
    else await load();
    setBusy(false);
  }

  async function markAllRead() {
    setBusy(true);
    const { error: updateError } = await client.from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_user_id", userId).is("read_at", null);
    if (updateError) setError(updateError.message);
    else await load();
    setBusy(false);
  }

  const unread = items.filter(item => !item.read_at).length;

  return <section className="social-main notification-panel">
    <div className="feed-heading"><div><p className="eyebrow">YOUR ACTIVITY</p><h1>Notifications</h1><p className="muted">{unread} unread notification{unread === 1 ? "" : "s"}</p></div><button type="button" disabled={busy || unread === 0} onClick={() => void markAllRead()}>Mark all read</button></div>
    {error && <p className="form-message" role="status">{error}</p>}
    {loading ? <p className="muted">Loading notifications…</p> : items.length === 0
      ? <div className="empty-feed"><h2>You’re all caught up.</h2><p>New follows, likes, comments, messages and LIVE invitations will appear here.</p></div>
      : <div className="notification-list">{items.map(item => {
        const actor = item.actor_user_id ? actors[item.actor_user_id] : null;
        return <article key={item.id} className={item.read_at ? "notification-item read" : "notification-item unread"}>
          <span className="notification-avatar">{(actor?.display_name ?? "T").slice(0, 1).toUpperCase()}</span>
          <div className="notification-copy"><p><strong>{actor?.display_name ?? "A TIKORA creator"}</strong> {descriptions[item.notification_type]}</p><time>{new Date(item.created_at).toLocaleString()}</time></div>
          {!item.read_at && <button type="button" disabled={busy} onClick={() => void markRead(item.id)}>Mark read</button>}
        </article>;
      })}</div>}
  </section>;
}
