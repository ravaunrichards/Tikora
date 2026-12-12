import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type SavedPost = {
  id: string;
  author_id: string;
  content: string;
  created_at: string;
  media_url: string | null;
  media_type: "image" | "video" | null;
};
type SavedAuthor = { id: string; username: string; display_name: string };

export function SavedPostsHub({ client, userId }: { client: SupabaseClient; userId: string }) {
  const [posts, setPosts] = useState<SavedPost[]>([]);
  const [authors, setAuthors] = useState<Record<string, SavedAuthor>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data: bookmarks, error: bookmarkError } = await client.from("post_bookmarks")
      .select("post_id,created_at").eq("user_id", userId).order("created_at", { ascending: false });
    if (bookmarkError) { setError(bookmarkError.message); setLoading(false); return; }
    const ids = (bookmarks ?? []).map(item => item.post_id);
    if (!ids.length) { setPosts([]); setAuthors({}); setLoading(false); return; }
    const { data, error: postError } = await client.from("posts")
      .select("id,author_id,content,created_at,media_url,media_type")
      .in("id", ids);
    if (postError) { setError(postError.message); setLoading(false); return; }
    const rows = (data ?? []) as SavedPost[];
    const authorIds = [...new Set(rows.map(post => post.author_id))];
    const { data: people, error: authorError } = authorIds.length
      ? await client.from("profiles").select("id,username,display_name").in("id", authorIds)
      : { data: [], error: null };
    if (authorError) setError(authorError.message);
    else setAuthors(Object.fromEntries(((people ?? []) as SavedAuthor[]).map(person => [person.id, person])));
    const order = new Map(ids.map((id, index) => [id, index]));
    setPosts(rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)));
    setLoading(false);
  }, [client, userId]);

  useEffect(() => {
    void load();
    const channel = client.channel(`tikora-saved-posts-${userId}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "post_bookmarks",
        filter: `user_id=eq.${userId}`
      }, () => { void load(); })
      .subscribe();
    return () => { void client.removeChannel(channel); };
  }, [client, userId, load]);

  async function remove(postId: string) {
    const { error: removeError } = await client.from("post_bookmarks")
      .delete().eq("user_id", userId).eq("post_id", postId);
    if (removeError) setError(removeError.message);
    else await load();
  }

  return <section className="social-main saved-posts-hub">
    <div className="feed-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h1>Saved posts</h1><p className="muted">Posts you bookmarked for later.</p></div></div>
    {error && <p className="form-message" role="status">{error}</p>}
    {loading ? <p className="muted">Loading saved posts…</p> : posts.length === 0
      ? <div className="empty-feed"><h2>No saved posts yet.</h2><p>Use the Save control on a post to add it to this collection.</p></div>
      : <div className="post-list">{posts.map(post => <article className="post-card" key={post.id}>
        <div className="post-author"><span className="avatar">{(authors[post.author_id]?.display_name ?? "T").slice(0, 1).toUpperCase()}</span><div><strong>{authors[post.author_id]?.display_name ?? "TIKORA creator"}</strong><span>@{authors[post.author_id]?.username ?? "creator"} · {new Date(post.created_at).toLocaleString()}</span></div></div>
        {post.content.trim() && <p className="post-content">{post.content}</p>}
        {post.media_url && (post.media_type === "video" ? <video className="post-media" src={post.media_url} controls playsInline preload="metadata" /> : <img className="post-media" src={post.media_url} alt="Saved creator media" loading="lazy" />)}
        <div className="post-actions"><button type="button" className="bookmark-button saved" onClick={() => void remove(post.id)}>★ Remove saved post</button></div>
      </article>)}</div>}
  </section>;
}
