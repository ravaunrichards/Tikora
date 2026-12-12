import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type ChatRow = { id: string; user_id: string; body: string; created_at: string };
type ChatProfile = { id: string; username: string; display_name: string };

export function LiveChat({
  client,
  sessionId,
  userId
}: {
  client: SupabaseClient;
  sessionId: string;
  userId: string;
}) {
  const [messages, setMessages] = useState<ChatRow[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ChatProfile>>({});
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async () => {
    const { data, error: loadError } = await client.from("live_chat_messages")
      .select("id,user_id,body,created_at")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (loadError) { setError(loadError.message); return; }
    const rows = ((data ?? []) as ChatRow[]).reverse();
    setMessages(rows);
    const ids = [...new Set(rows.map(row => row.user_id))];
    if (!ids.length) { setProfiles({}); return; }
    const { data: people, error: profileError } = await client.from("profiles")
      .select("id,username,display_name")
      .in("id", ids);
    if (profileError) setError(profileError.message);
    else setProfiles(Object.fromEntries(((people ?? []) as ChatProfile[]).map(person => [person.id, person])));
  }, [client, sessionId]);

  useEffect(() => {
    void loadMessages();
    const channel = client.channel(`tikora-live-chat-${sessionId}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "live_chat_messages",
        filter: `session_id=eq.${sessionId}`
      }, () => { void loadMessages(); })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [client, sessionId, loadMessages]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || body.length > 500 || sending) return;
    setSending(true);
    const { error: sendError } = await client.from("live_chat_messages").insert({
      session_id: sessionId,
      user_id: userId,
      body
    });
    if (sendError) setError(sendError.message);
    else {
      setDraft("");
      setError("");
      await loadMessages();
    }
    setSending(false);
  }

  return <section className="live-chat-panel" aria-label="LIVE chat">
    <div className="live-chat-heading"><h3>LIVE chat</h3><span>{messages.length} recent messages</span></div>
    <div className="live-chat-messages" aria-live="polite">
      {messages.length === 0 ? <p className="muted">Be the first to join the conversation.</p> : messages.map(message => (
        <article key={message.id} className="live-chat-message">
          <strong>{profiles[message.user_id]?.display_name ?? "TIKORA creator"}</strong>
          <span>{message.body}</span>
          <time>{new Date(message.created_at).toLocaleTimeString()}</time>
        </article>
      ))}
    </div>
    {error && <p className="form-message" role="status">{error}</p>}
    <form className="live-chat-form" onSubmit={send}>
      <input value={draft} onChange={event => setDraft(event.target.value)} maxLength={500} placeholder="Send a message…" aria-label="Send a LIVE chat message" />
      <button type="submit" disabled={sending || !draft.trim()}>{sending ? "Sending…" : "Send"}</button>
    </form>
  </section>;
}
