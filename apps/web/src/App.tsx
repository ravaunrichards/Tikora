import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./lib/supabase";

type Profile = { id: string; username: string; display_name: string; bio: string; avatar_url: string | null };
type Post = { id: string; author_id: string; content: string; created_at: string };
type PostComment = { id: string; post_id: string; author_id: string; content: string; created_at: string; author: Profile | null };
type FeedPost = Post & { author: Profile | null; likes: number; liked: boolean; following: boolean; comments: PostComment[] };

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [draft, setDraft] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [displayNameDraft, setDisplayNameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedMode, setFeedMode] = useState<"for-you" | "following">("for-you");

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const loadProduct = useCallback(async () => {
    if (!supabase || !session) return;
    setLoadingFeed(true);
    const [profileResult, followsResult] = await Promise.all([
      supabase.from("profiles").select("id,username,display_name,bio,avatar_url").eq("id", session.user.id).maybeSingle(),
      supabase.from("follows").select("following_id").eq("follower_id", session.user.id)
    ]);
    if (profileResult.error) setMessage(profileResult.error.message);
    else {
      const currentProfile = profileResult.data as Profile | null;
      setProfile(currentProfile);
      setDisplayNameDraft(currentProfile?.display_name ?? "");
      setBioDraft(currentProfile?.bio ?? "");
    }
    if (followsResult.error) setMessage(followsResult.error.message);
    const followedIds = ((followsResult.data ?? []) as { following_id: string }[]).map(row => row.following_id);
    const basePostsQuery = supabase.from("posts").select("id,author_id,content,created_at").eq("visibility", "public").order("created_at", { ascending: false }).limit(50);
    const postResult = feedMode === "following"
      ? followedIds.length ? await basePostsQuery.in("author_id", followedIds) : { data: [], error: null }
      : await basePostsQuery;
    if (postResult.error) {
      setMessage(postResult.error.message);
      setPosts([]);
      setLoadingFeed(false);
      return;
    }
    const rows = (postResult.data ?? []) as Post[];
    const authorIds = [...new Set(rows.map(row => row.author_id))];
    const postIds = rows.map(row => row.id);
    const [authorsResult, likesResult, commentsResult] = await Promise.all([
      authorIds.length ? supabase.from("profiles").select("id,username,display_name,bio,avatar_url").in("id", authorIds) : Promise.resolve({ data: [], error: null }),
      postIds.length ? supabase.from("post_likes").select("post_id,user_id").in("post_id", postIds) : Promise.resolve({ data: [], error: null }),
      postIds.length ? supabase.from("post_comments").select("id,post_id,author_id,content,created_at").in("post_id", postIds).eq("moderation_status", "visible").order("created_at", { ascending: true }) : Promise.resolve({ data: [], error: null })
    ]);
    if (authorsResult.error) setMessage(authorsResult.error.message);
    if (likesResult.error) setMessage(likesResult.error.message);
    if (commentsResult.error && commentsResult.error.code !== "42P01") setMessage(commentsResult.error.message);
    const rawComments = (commentsResult.data ?? []) as Omit<PostComment, "author">[];
    const commentAuthorIds = [...new Set(rawComments.map(comment => comment.author_id))];
    const commentAuthorsResult = commentAuthorIds.length
      ? await supabase.from("profiles").select("id,username,display_name,bio,avatar_url").in("id", commentAuthorIds)
      : { data: [], error: null };
    if (commentAuthorsResult.error) setMessage(commentAuthorsResult.error.message);
    const authors = new Map(((authorsResult.data ?? []) as Profile[]).map(author => [author.id, author]));
    const commentAuthors = new Map(((commentAuthorsResult.data ?? []) as Profile[]).map(author => [author.id, author]));
    const likes = (likesResult.data ?? []) as { post_id: string; user_id: string }[];
    const comments = rawComments.map(comment => ({ ...comment, author: commentAuthors.get(comment.author_id) ?? null }));
    setPosts(rows.map(row => ({
      ...row,
      author: authors.get(row.author_id) ?? null,
      likes: likes.filter(like => like.post_id === row.id).length,
      liked: likes.some(like => like.post_id === row.id && like.user_id === session.user.id),
      following: followedIds.includes(row.author_id),
      comments: comments.filter(comment => comment.post_id === row.id)
    })));
    setLoadingFeed(false);
  }, [session, feedMode]);

  useEffect(() => { void loadProduct(); }, [loadProduct]);

  async function sendSignInLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: window.location.origin } });
    setMessage(error ? error.message : "Check your email for your secure sign-in link.");
    setBusy(false);
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !session || !draft.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("posts").insert({ author_id: session.user.id, content: draft.trim(), visibility: "public" });
    if (error) setMessage(error.message);
    else { setDraft(""); setMessage("Your post is published."); await loadProduct(); }
    setBusy(false);
  }

  async function toggleLike(post: FeedPost) {
    if (!supabase || !session) return;
    setPosts(current => current.map(item => item.id === post.id ? { ...item, liked: !item.liked, likes: item.likes + (item.liked ? -1 : 1) } : item));
    const result = post.liked
      ? await supabase.from("post_likes").delete().eq("post_id", post.id).eq("user_id", session.user.id)
      : await supabase.from("post_likes").insert({ post_id: post.id, user_id: session.user.id });
    if (result.error) { setMessage(result.error.message); await loadProduct(); }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !session) return;
    const displayName = displayNameDraft.trim();
    const bio = bioDraft.trim();
    if (!displayName || displayName.length > 60 || bio.length > 160) {
      setMessage("Display name must be 1–60 characters and bio must be 160 characters or fewer.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ display_name: displayName, bio, updated_at: new Date().toISOString() }).eq("id", session.user.id);
    if (error) setMessage(error.message);
    else {
      setProfile(current => current ? { ...current, display_name: displayName, bio } : current);
      setMessage("Profile updated.");
    }
    setBusy(false);
  }

  async function toggleFollow(post: FeedPost) {
    if (!supabase || !session || post.author_id === session.user.id) return;
    const result = post.following
      ? await supabase.from("follows").delete().eq("follower_id", session.user.id).eq("following_id", post.author_id)
      : await supabase.from("follows").insert({ follower_id: session.user.id, following_id: post.author_id });
    if (result.error) setMessage(result.error.message);
    else await loadProduct();
  }

  async function addComment(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();
    if (!supabase || !session) return;
    const content = (commentDrafts[postId] ?? "").trim();
    if (!content) return;
    setBusy(true);
    const { error } = await supabase.from("post_comments").insert({ post_id: postId, author_id: session.user.id, content });
    if (error) setMessage(error.message);
    else {
      setCommentDrafts(current => ({ ...current, [postId]: "" }));
      await loadProduct();
    }
    setBusy(false);
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  }

  if (!isSupabaseConfigured) return <main className="setup-page"><div className="brand"><span className="brand-mark">T</span><span>TIKORA</span></div><section className="setup-card"><p className="eyebrow">DATABASE CONNECTION REQUIRED</p><h1>Bring your community <span>to life.</span></h1><p className="muted">Create a dedicated TIKORA Supabase project, add its URL and publishable key to <code>apps/web/.env.local</code>, then apply the TIKORA database migrations.</p><p className="warning">Do not use the Minglora project. Never put a Supabase secret key in this browser app.</p></section></main>;

  if (!session) return <main className="auth-page"><div className="auth-art"><div className="brand"><span className="brand-mark">T</span><span>TIKORA</span></div><div className="hero-copy"><p className="eyebrow">CREATE · CONNECT · DISCOVER</p><h1>Make your<br />moment <span>matter.</span></h1><p>A place for your videos, your people and the things you love.</p></div></div><section className="auth-panel"><div className="auth-form-wrap"><p className="eyebrow">WELCOME TO TIKORA</p><h2>Sign in or create<br />your account</h2><p className="muted">We'll email you a secure, one-time sign-in link.</p><form onSubmit={sendSignInLink}><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /><button type="submit" disabled={busy}>{busy ? "Sending link…" : "Continue with email"}</button></form>{message && <p className="form-message" role="status">{message}</p>}<p className="fine-print">By continuing, you agree to TIKORA's Terms of Service and Privacy Policy.</p></div></section></main>;

  return <main className="social-app">
    <header className="social-topbar"><a className="brand" href="#"><span className="brand-mark">T</span><span>TIKORA</span></a><div className="social-account"><span className="avatar">{(profile?.display_name || session.user.email || "T").slice(0,1).toUpperCase()}</span><span>{profile?.display_name || session.user.email}</span><button className="signout" onClick={signOut}>Sign out</button></div></header>
    <div className="social-layout"><aside className="social-sidebar"><p className="eyebrow">YOUR SPACE</p><button type="button" className={feedMode === "for-you" ? "social-nav active" : "social-nav"} onClick={() => setFeedMode("for-you")}>⌂　For You</button><button type="button" className={feedMode === "following" ? "social-nav active" : "social-nav"} onClick={() => setFeedMode("following")}>♡　Following</button><span className="social-nav disabled" aria-disabled="true">◉　LIVE · setup pending</span><span className="social-nav disabled" aria-disabled="true">⌕　Discover · setup pending</span><form className="profile-mini profile-edit" onSubmit={saveProfile}><strong>Edit your profile</strong><span>@{profile?.username || "setting-up"}</span><label htmlFor="display-name">Display name</label><input id="display-name" value={displayNameDraft} onChange={event => setDisplayNameDraft(event.target.value)} maxLength={60} required /><label htmlFor="profile-bio">Bio</label><textarea id="profile-bio" value={bioDraft} onChange={event => setBioDraft(event.target.value)} maxLength={160} rows={3} /><button type="submit" disabled={busy}>Save profile</button></form></aside>
    <section className="social-main" id="feed"><div className="feed-heading"><div><p className="eyebrow">YOUR COMMUNITY</p><h1>{feedMode === "for-you" ? "For You" : "Following"}</h1><p className="muted">{feedMode === "for-you" ? "Fresh public posts from the TIKORA community." : "Recent public posts from creators you follow."}</p></div></div>
      <form className="composer" onSubmit={publish}><label htmlFor="post-draft">Share something with your community</label><textarea id="post-draft" value={draft} onChange={event => setDraft(event.target.value)} maxLength={4000} placeholder="What's happening?" rows={3} /><div className="composer-footer"><span>{draft.length}/4000</span><button type="submit" disabled={busy || !draft.trim()}>{busy ? "Publishing…" : "Publish post"}</button></div></form>
      {message && <p className="form-message" role="status">{message}</p>}
      {loadingFeed ? <p className="muted">Loading your feed…</p> : posts.length === 0 ? <div className="empty-feed"><h2>Your feed starts here.</h2><p>Be the first to publish a post and start the conversation.</p></div> : <div className="post-list">{posts.map(post => <article className="post-card" key={post.id}><div className="post-author"><span className="avatar">{(post.author?.display_name || "T").slice(0,1).toUpperCase()}</span><div><strong>{post.author?.display_name || "TIKORA creator"}</strong><span>@{post.author?.username || "creator"} · {new Date(post.created_at).toLocaleString()}</span></div>{post.author_id !== session.user.id && <button className="follow-button" onClick={() => void toggleFollow(post)}>{post.following ? "Following" : "Follow"}</button>}</div><p className="post-content">{post.content}</p><div className="post-actions"><button className={post.liked ? "like-button liked" : "like-button"} onClick={() => void toggleLike(post)} aria-pressed={post.liked}>♥ {post.likes} {post.likes === 1 ? "like" : "likes"}</button><span className="comment-count">{post.comments.length} {post.comments.length === 1 ? "comment" : "comments"}</span></div><div className="comment-list">{post.comments.map(comment => <div className="comment-item" key={comment.id}><strong>{comment.author?.display_name || "TIKORA creator"}</strong><span>{comment.content}</span></div>)}</div><form className="comment-form" onSubmit={event => void addComment(event, post.id)}><input aria-label="Write a comment" maxLength={2000} value={commentDrafts[post.id] ?? ""} onChange={event => setCommentDrafts(current => ({ ...current, [post.id]: event.target.value }))} placeholder="Add a comment…" /><button type="submit" disabled={busy || !(commentDrafts[post.id] ?? "").trim()}>Comment</button></form></article>)}</div>}
    </section></div>
  </main>;
}
