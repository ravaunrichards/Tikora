import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import { LiveHub } from "./features/cohost/LiveHub";
import { DiscoveryHub } from "./features/discovery/DiscoveryHub";
import { NotificationPanel } from "./features/notifications/NotificationPanel";
import { SavedPostsHub } from "./features/bookmarks/SavedPostsHub";

type Profile = { id: string; username: string; display_name: string; bio: string; avatar_url: string | null };
type Post = { id: string; author_id: string; content: string; created_at: string; media_url: string | null; media_type: "image" | "video" | null; media_storage_path: string | null };
type PostComment = { id: string; post_id: string; author_id: string; content: string; created_at: string; author: Profile | null };
type FeedPost = Post & { author: Profile | null; likes: number; liked: boolean; bookmarked: boolean; following: boolean; comments: PostComment[] };
type DirectMessage = { id: string; conversation_id: string; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };
type ConversationSummary = { id: string; peer: Profile | null; lastMessage: string; updatedAt: string };

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [draft, setDraft] = useState("");
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [displayNameDraft, setDisplayNameDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [feedMode, setFeedMode] = useState<"for-you" | "following">("for-you");
  const [activePanel, setActivePanel] = useState<"feed" | "messages" | "live" | "discover" | "notifications" | "saved">("feed");
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversation, setActiveConversation] = useState<string | null>(null);
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([]);
  const [directDraft, setDirectDraft] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const [messageSearchResults, setMessageSearchResults] = useState<Profile[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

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
    const basePostsQuery = supabase.from("posts").select("id,author_id,content,created_at,media_url,media_type,media_storage_path").eq("visibility", "public").order("created_at", { ascending: false }).limit(50);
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
    const [authorsResult, likesResult, commentsResult, bookmarksResult] = await Promise.all([
      authorIds.length ? supabase.from("profiles").select("id,username,display_name,bio,avatar_url").in("id", authorIds) : Promise.resolve({ data: [], error: null }),
      postIds.length ? supabase.from("post_likes").select("post_id,user_id").in("post_id", postIds) : Promise.resolve({ data: [], error: null }),
      postIds.length ? supabase.from("post_comments").select("id,post_id,author_id,content,created_at").in("post_id", postIds).eq("moderation_status", "visible").order("created_at", { ascending: true }) : Promise.resolve({ data: [], error: null }),
      postIds.length ? supabase.from("post_bookmarks").select("post_id,user_id").eq("user_id", session.user.id).in("post_id", postIds) : Promise.resolve({ data: [], error: null })
    ]);
    if (authorsResult.error) setMessage(authorsResult.error.message);
    if (likesResult.error) setMessage(likesResult.error.message);
    if (commentsResult.error && commentsResult.error.code !== "42P01") setMessage(commentsResult.error.message);
    if (bookmarksResult.error) setMessage(bookmarksResult.error.message);
    const rawComments = (commentsResult.data ?? []) as Omit<PostComment, "author">[];
    const commentAuthorIds = [...new Set(rawComments.map(comment => comment.author_id))];
    const commentAuthorsResult = commentAuthorIds.length
      ? await supabase.from("profiles").select("id,username,display_name,bio,avatar_url").in("id", commentAuthorIds)
      : { data: [], error: null };
    if (commentAuthorsResult.error) setMessage(commentAuthorsResult.error.message);
    const authors = new Map(((authorsResult.data ?? []) as Profile[]).map(author => [author.id, author]));
    const commentAuthors = new Map(((commentAuthorsResult.data ?? []) as Profile[]).map(author => [author.id, author]));
    const likes = (likesResult.data ?? []) as { post_id: string; user_id: string }[];
    const bookmarks = (bookmarksResult.data ?? []) as { post_id: string; user_id: string }[];
    const comments = rawComments.map(comment => ({ ...comment, author: commentAuthors.get(comment.author_id) ?? null }));
    setPosts(rows.map(row => ({
      ...row,
      author: authors.get(row.author_id) ?? null,
      likes: likes.filter(like => like.post_id === row.id).length,
      liked: likes.some(like => like.post_id === row.id && like.user_id === session.user.id),
      bookmarked: bookmarks.some(bookmark => bookmark.post_id === row.id && bookmark.user_id === session.user.id),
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
    if (!supabase || !session || (!draft.trim() && !mediaFile)) return;
    setBusy(true);
    let uploadedPath: string | null = null;
    let mediaFields: { media_url?: string; media_storage_path?: string; media_type?: "image" | "video" } = {};
    if (mediaFile) {
      const extension = mediaFile.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "media";
      uploadedPath = `${session.user.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("tikora-media").upload(uploadedPath, mediaFile, {
        cacheControl: "3600",
        contentType: mediaFile.type,
        upsert: false
      });
      if (uploadError) {
        setMessage(uploadError.message);
        setBusy(false);
        return;
      }
      const publicUrl = supabase.storage.from("tikora-media").getPublicUrl(uploadedPath).data.publicUrl;
      mediaFields = {
        media_url: publicUrl,
        media_storage_path: uploadedPath,
        media_type: mediaFile.type.startsWith("video/") ? "video" : "image"
      };
    }
    const { error } = await supabase.from("posts").insert({
      author_id: session.user.id,
      content: draft.trim(),
      visibility: "public",
      ...mediaFields
    });
    if (error) {
      setMessage(error.message);
      if (uploadedPath) await supabase.storage.from("tikora-media").remove([uploadedPath]);
    } else {
      setDraft("");
      setMediaFile(null);
      setMessage("Your post is published.");
      await loadProduct();
    }
    setBusy(false);
  }

  async function deletePost(post: FeedPost) {
    if (!supabase || !session || post.author_id !== session.user.id) return;
    if (!window.confirm("Delete this post permanently?")) return;
    setBusy(true);
    const { error } = await supabase.from("posts").delete().eq("id", post.id).eq("author_id", session.user.id);
    if (error) setMessage(error.message);
    else {
      if (post.media_storage_path) {
        const { error: storageError } = await supabase.storage.from("tikora-media").remove([post.media_storage_path]);
        if (storageError) setMessage(`Post deleted, but its media cleanup needs attention: ${storageError.message}`);
      }
      setPosts(current => current.filter(item => item.id !== post.id));
      else setMessage("Post deleted.");
    }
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

  async function toggleBookmark(post: FeedPost) {
    if (!supabase || !session) return;
    setPosts(current => current.map(item => item.id === post.id ? { ...item, bookmarked: !item.bookmarked } : item));
    const result = post.bookmarked
      ? await supabase.from("post_bookmarks").delete().eq("post_id", post.id).eq("user_id", session.user.id)
      : await supabase.from("post_bookmarks").insert({ post_id: post.id, user_id: session.user.id });
    if (result.error) { setMessage(result.error.message); await loadProduct(); }
  }

  async function uploadAvatar() {
    if (!supabase || !session || !avatarFile) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(avatarFile.type) || avatarFile.size > 5 * 1024 * 1024) {
      setMessage("Choose a JPG, PNG or WebP avatar up to 5 MB.");
      return;
    }
    setBusy(true);
    const extension = avatarFile.type === "image/png" ? "png" : avatarFile.type === "image/webp" ? "webp" : "jpg";
    const path = `${session.user.id}/profile/avatar-${Date.now()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("tikora-media").upload(path, avatarFile, { cacheControl: "3600", contentType: avatarFile.type, upsert: true });
    if (uploadError) {
      setMessage(uploadError.message);
      setBusy(false);
      return;
    }
    const avatarUrl = supabase.storage.from("tikora-media").getPublicUrl(path).data.publicUrl;
    const { error: profileError } = await supabase.from("profiles").update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() }).eq("id", session.user.id);
    if (profileError) setMessage(profileError.message);
    else {
      setProfile(current => current ? { ...current, avatar_url: avatarUrl } : current);
      setAvatarFile(null);
      setMessage("Profile photo updated.");
    }
    setBusy(false);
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

  async function reportPost(post: FeedPost) {
    if (!supabase || !session || post.author_id === session.user.id) return;
    const reason = window.prompt("Why are you reporting this post? Enter spam, harassment, hate, violence, impersonation, or other.");
    if (!reason) return;
    const normalizedReason = reason.trim().slice(0, 100);
    if (normalizedReason.length < 3) {
      setMessage("Please provide a report reason of at least 3 characters.");
      return;
    }
    const details = window.prompt("Add any helpful context (optional, up to 2,000 characters).") ?? "";
    setBusy(true);
    const { error } = await supabase.from("content_reports").insert({
      reporter_id: session.user.id,
      target_type: "post",
      target_id: post.id,
      reason: normalizedReason,
      details: details.slice(0, 2000)
    });
    setMessage(error ? error.message : "Thank you. Your report has been sent to TIKORA moderation.");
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

  const loadConversations = useCallback(async () => {
    if (!supabase || !session) return;
    const memberships = await supabase.from("conversation_participants").select("conversation_id").eq("user_id", session.user.id);
    if (memberships.error) { setMessage(memberships.error.message); return; }
    const ids = [...new Set((memberships.data ?? []).map(row => row.conversation_id))];
    if (!ids.length) { setConversations([]); return; }
    const [participants, messages] = await Promise.all([
      supabase.from("conversation_participants").select("conversation_id,user_id").in("conversation_id", ids),
      supabase.from("direct_messages").select("conversation_id,body,created_at").in("conversation_id", ids).order("created_at", { ascending: false })
    ]);
    if (participants.error) { setMessage(participants.error.message); return; }
    if (messages.error) { setMessage(messages.error.message); return; }
    const peerIds = [...new Set((participants.data ?? []).filter(row => row.user_id !== session.user.id).map(row => row.user_id))];
    const peers = peerIds.length
      ? await supabase.from("profiles").select("id,username,display_name,bio,avatar_url").in("id", peerIds)
      : { data: [], error: null };
    if (peers.error) setMessage(peers.error.message);
    const peerMap = new Map(((peers.data ?? []) as Profile[]).map(item => [item.id, item]));
    const latestByConversation = new Map<string, { body: string; created_at: string }>();
    for (const item of messages.data ?? []) if (!latestByConversation.has(item.conversation_id)) latestByConversation.set(item.conversation_id, item);
    setConversations(ids.map(id => {
      const peerId = (participants.data ?? []).find(row => row.conversation_id === id && row.user_id !== session.user.id)?.user_id;
      const latest = latestByConversation.get(id);
      return { id, peer: peerId ? peerMap.get(peerId) ?? null : null, lastMessage: latest?.body ?? "Start a conversation", updatedAt: latest?.created_at ?? "" };
    }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }, [session]);

  const loadDirectMessages = useCallback(async (conversationId: string) => {
    if (!supabase || !session) return;
    setLoadingMessages(true);
    const { data, error } = await supabase.from("direct_messages")
      .select("id,conversation_id,sender_id,recipient_id,body,created_at,read_at")
      .eq("conversation_id", conversationId).order("created_at", { ascending: true }).limit(100);
    if (error) setMessage(error.message);
    else {
      setDirectMessages((data ?? []) as DirectMessage[]);
      const unread = (data ?? []).filter(item => item.recipient_id === session.user.id && !item.read_at).map(item => item.id);
      if (unread.length) {
        const { error: readError } = await supabase.from("direct_messages").update({ read_at: new Date().toISOString() }).in("id", unread).eq("recipient_id", session.user.id);
        if (readError) setMessage(readError.message);
      }
    }
    setLoadingMessages(false);
  }, [session]);

  useEffect(() => { void loadConversations(); }, [loadConversations]);

  useEffect(() => {
    if (!supabase || !activeConversation) return;
    void loadDirectMessages(activeConversation);
    const channel = supabase.channel(`tikora-messages-${activeConversation}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages", filter: `conversation_id=eq.${activeConversation}` }, () => {
        void loadDirectMessages(activeConversation);
        void loadConversations();
      }).subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [activeConversation, loadDirectMessages, loadConversations]);

  async function searchMessageUsers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !session || !messageSearch.trim()) return;
    const term = messageSearch.trim().replace(/[,%_\\\\]/g, "");
    if (!term) return;
    const columns = "id,username,display_name,bio,avatar_url";
    const [byUsername, byName] = await Promise.all([
      supabase.from("profiles").select(columns).ilike("username", `%${term}%`).neq("id", session.user.id).eq("account_status", "active").limit(10),
      supabase.from("profiles").select(columns).ilike("display_name", `%${term}%`).neq("id", session.user.id).eq("account_status", "active").limit(10)
    ]);
    if (byUsername.error) setMessage(byUsername.error.message);
    else if (byName.error) setMessage(byName.error.message);
    else setMessageSearchResults([...new Map([...((byUsername.data ?? []) as Profile[]), ...((byName.data ?? []) as Profile[])].map(person => [person.id, person])).values()].slice(0, 10));
  }

  async function openDirectConversation(otherUserId: string) {
    if (!supabase) return;
    const { data, error } = await supabase.rpc("tikora_start_direct_conversation", { other_user_id: otherUserId });
    if (error) { setMessage(error.message); return; }
    setActiveConversation(data as string);
    setActivePanel("messages");
    setMessageSearchResults([]);
    setMessageSearch("");
    await loadConversations();
  }

  async function sendDirectMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !session || !activeConversation || !directDraft.trim()) return;
    const peer = conversations.find(item => item.id === activeConversation)?.peer;
    if (!peer) return;
    const body = directDraft.trim();
    const { error } = await supabase.from("direct_messages").insert({
      conversation_id: activeConversation, sender_id: session.user.id, recipient_id: peer.id, body
    });
    if (error) setMessage(error.message);
    else {
      setDirectDraft("");
      await loadDirectMessages(activeConversation);
      await loadConversations();
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  }

  if (!isSupabaseConfigured) return <main className="setup-page"><div className="brand"><span className="brand-mark">T</span><span>TIKORA</span></div><section className="setup-card"><p className="eyebrow">DATABASE CONNECTION REQUIRED</p><h1>Bring your community <span>to life.</span></h1><p className="muted">Create a dedicated TIKORA Supabase project, add its URL and publishable key to <code>apps/web/.env.local</code>, then apply the TIKORA database migrations.</p><p className="warning">Do not use the Minglora project. Never put a Supabase secret key in this browser app.</p></section></main>;

  if (!session) return <main className="auth-page"><div className="auth-art"><div className="brand"><span className="brand-mark">T</span><span>TIKORA</span></div><div className="hero-copy"><p className="eyebrow">CREATE · CONNECT · DISCOVER</p><h1>Make your<br />moment <span>matter.</span></h1><p>A place for your videos, your people and the things you love.</p></div></div><section className="auth-panel"><div className="auth-form-wrap"><p className="eyebrow">WELCOME TO TIKORA</p><h2>Sign in or create<br />your account</h2><p className="muted">We'll email you a secure, one-time sign-in link.</p><form onSubmit={sendSignInLink}><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /><button type="submit" disabled={busy}>{busy ? "Sending link…" : "Continue with email"}</button></form>{message && <p className="form-message" role="status">{message}</p>}<p className="fine-print">By continuing, you agree to TIKORA's Terms of Service and Privacy Policy.</p></div></section></main>;

  return <main className="social-app">
    <header className="social-topbar"><a className="brand" href="#"><span className="brand-mark">T</span><span>TIKORA</span></a><div className="social-account">{profile?.avatar_url ? <img className="avatar avatar-image" src={profile.avatar_url} alt="" /> : <span className="avatar">{(profile?.display_name || session.user.email || "T").slice(0,1).toUpperCase()}</span>}<span>{profile?.display_name || session.user.email}</span><button className="signout" onClick={signOut}>Sign out</button></div></header>
    <div className="social-layout"><aside className="social-sidebar"><p className="eyebrow">YOUR SPACE</p><button type="button" className={activePanel === "feed" && feedMode === "for-you" ? "social-nav active" : "social-nav"} onClick={() => { setActivePanel("feed"); setFeedMode("for-you"); }}>⌂　For You</button><button type="button" className={activePanel === "feed" && feedMode === "following" ? "social-nav active" : "social-nav"} onClick={() => { setActivePanel("feed"); setFeedMode("following"); }}>♡　Following</button><button type="button" className={activePanel === "messages" ? "social-nav active" : "social-nav"} onClick={() => setActivePanel("messages")}>✉　Messages</button><button type="button" className={activePanel === "notifications" ? "social-nav active" : "social-nav"} onClick={() => setActivePanel("notifications")}>♢　Notifications</button><button type="button" className={activePanel === "saved" ? "social-nav active" : "social-nav"} onClick={() => setActivePanel("saved")}>☆　Saved posts</button><button type="button" className={activePanel === "live" ? "social-nav active" : "social-nav"} onClick={() => setActivePanel("live")}>◉　LIVE</button><button type="button" className={activePanel === "discover" ? "social-nav active" : "social-nav"} onClick={() => setActivePanel("discover")}>⌕　Discover</button><form className="profile-mini profile-edit" onSubmit={saveProfile}><strong>Edit your profile</strong><div className="profile-avatar-editor">{profile?.avatar_url ? <img src={profile.avatar_url} alt="Your profile" /> : <span className="avatar">{(profile?.display_name || "T").slice(0,1).toUpperCase()}</span>}<div><span>@{profile?.username || "setting-up"}</span><label htmlFor="profile-avatar">Profile photo</label><input id="profile-avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setAvatarFile(event.target.files?.[0] ?? null)} /></div></div>{avatarFile && <button type="button" onClick={() => void uploadAvatar()} disabled={busy}>Upload photo</button>}<label htmlFor="display-name">Display name</label><input id="display-name" value={displayNameDraft} onChange={event => setDisplayNameDraft(event.target.value)} maxLength={60} required /><label htmlFor="profile-bio">Bio</label><textarea id="profile-bio" value={bioDraft} onChange={event => setBioDraft(event.target.value)} maxLength={160} rows={3} /><button type="submit" disabled={busy}>Save profile</button></form></aside>
    {activePanel === "saved" ? <SavedPostsHub client={supabase!} userId={session.user.id} /> : activePanel === "notifications" ? <NotificationPanel client={supabase!} userId={session.user.id} /> : activePanel === "live" ? <LiveHub client={supabase!} userId={session.user.id} /> : activePanel === "discover" ? <DiscoveryHub client={supabase!} userId={session.user.id} /> : activePanel === "messages" ? <section className="social-main inbox-main"><div className="feed-heading"><div><p className="eyebrow">PRIVATE CONVERSATIONS</p><h1>Messages</h1><p className="muted">Direct messages are private to the two people in each conversation.</p></div></div><form className="message-search" onSubmit={searchMessageUsers}><label htmlFor="message-search">Find a creator</label><div><input id="message-search" value={messageSearch} onChange={event => setMessageSearch(event.target.value)} placeholder="Search username or display name" /><button type="submit">Search</button></div></form>{messageSearchResults.length > 0 && <div className="message-search-results">{messageSearchResults.map(person => <button key={person.id} type="button" onClick={() => void openDirectConversation(person.id)}><strong>{person.display_name}</strong><span>@{person.username}</span><span>Message</span></button>)}</div>}<div className="inbox-layout"><aside className="conversation-list"><h2>Your conversations</h2>{conversations.length === 0 ? <p className="muted">No conversations yet. Search for a creator to start one.</p> : conversations.map(item => <button key={item.id} type="button" className={activeConversation === item.id ? "conversation-item selected" : "conversation-item"} onClick={() => setActiveConversation(item.id)}><strong>{item.peer?.display_name ?? "TIKORA creator"}</strong><span>@{item.peer?.username ?? "creator"}</span><small>{item.lastMessage}</small></button>)}</aside><div className="message-thread">{activeConversation ? <><div className="thread-heading"><strong>{conversations.find(item => item.id === activeConversation)?.peer?.display_name ?? "Conversation"}</strong><span>Private direct message</span></div><div className="thread-messages">{loadingMessages ? <p className="muted">Loading messages…</p> : directMessages.length === 0 ? <p className="muted">This is the beginning of your conversation.</p> : directMessages.map(item => <div key={item.id} className={item.sender_id === session.user.id ? "direct-message own" : "direct-message"}><p>{item.body}</p><time>{new Date(item.created_at).toLocaleString()}</time></div>)}</div><form className="direct-message-form" onSubmit={sendDirectMessage}><input value={directDraft} onChange={event => setDirectDraft(event.target.value)} maxLength={5000} placeholder="Write a private message…" aria-label="Write a private message" /><button type="submit" disabled={!directDraft.trim()}>Send</button></form></> : <div className="thread-empty"><h2>Select a conversation</h2><p className="muted">Choose an existing conversation or search for a creator.</p></div>}</div></div></section> : <section className="social-main" id="feed"><div className="feed-heading"><div><p className="eyebrow">YOUR COMMUNITY</p><h1>{feedMode === "for-you" ? "For You" : "Following"}</h1><p className="muted">{feedMode === "for-you" ? "Fresh public posts from the TIKORA community." : "Recent public posts from creators you follow."}</p></div></div>
      <form className="composer" onSubmit={publish}><label htmlFor="post-draft">Share something with your community</label><textarea id="post-draft" value={draft} onChange={event => setDraft(event.target.value)} maxLength={4000} placeholder="What's happening?" rows={3} /><div className="media-upload-row"><label htmlFor="post-media">Add a photo or video</label><input id="post-media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={event => { const file = event.target.files?.[0] ?? null; const allowed = ["image/jpeg","image/png","image/webp","video/mp4","video/webm","video/quicktime"]; if (file && (!allowed.includes(file.type) || file.size > 262144000)) { setMessage("Choose a JPG, PNG, WebP, MP4, WebM or MOV file up to 250 MB."); setMediaFile(null); event.currentTarget.value = ""; return; } setMediaFile(file); }} /><span className="media-upload-hint">Up to 250 MB · JPG, PNG, WebP, MP4, WebM or MOV</span>{mediaFile && <span className="media-file-name">{mediaFile.name} <button type="button" onClick={() => setMediaFile(null)}>Remove</button></span>}</div><div className="composer-footer"><span>{draft.length}/4000</span><button type="submit" disabled={busy || (!draft.trim() && !mediaFile)}>{busy ? "Publishing…" : "Publish post"}</button></div></form>
      {message && <p className="form-message" role="status">{message}</p>}
      {loadingFeed ? <p className="muted">Loading your feed…</p> : posts.length === 0 ? <div className="empty-feed"><h2>Your feed starts here.</h2><p>Be the first to publish a post and start the conversation.</p></div> : <div className="post-list">{posts.map(post => <article className="post-card" key={post.id}><div className="post-author">{post.author?.avatar_url ? <img className="avatar avatar-image" src={post.author.avatar_url} alt="" /> : <span className="avatar">{(post.author?.display_name || "T").slice(0,1).toUpperCase()}</span>}<div><strong>{post.author?.display_name || "TIKORA creator"}</strong><span>@{post.author?.username || "creator"} · {new Date(post.created_at).toLocaleString()}</span></div>{post.author_id !== session.user.id && <button className="follow-button" onClick={() => void toggleFollow(post)}>{post.following ? "Following" : "Follow"}</button>}{post.author_id === session.user.id && <button className="delete-post-button" type="button" onClick={() => void deletePost(post)} disabled={busy}>Delete post</button>}{post.author_id !== session.user.id && <button className="report-post-button" type="button" onClick={() => void reportPost(post)} disabled={busy}>Report</button>}</div>{post.content.trim() && <p className="post-content">{post.content}</p>}{post.media_url && (post.media_type === "video" ? <video className="post-media" src={post.media_url} controls playsInline preload="metadata" /> : <img className="post-media" src={post.media_url} alt={`${post.author?.display_name || "Creator"} shared media`} loading="lazy" />)}<div className="post-actions"><button className={post.liked ? "like-button liked" : "like-button"} onClick={() => void toggleLike(post)} aria-pressed={post.liked}>♥ {post.likes} {post.likes === 1 ? "like" : "likes"}</button><button className={post.bookmarked ? "bookmark-button saved" : "bookmark-button"} onClick={() => void toggleBookmark(post)} aria-pressed={post.bookmarked}>{post.bookmarked ? "★ Saved" : "☆ Save"}</button><span className="comment-count">{post.comments.length} {post.comments.length === 1 ? "comment" : "comments"}</span></div><div className="comment-list">{post.comments.map(comment => <div className="comment-item" key={comment.id}><strong>{comment.author?.display_name || "TIKORA creator"}</strong><span>{comment.content}</span></div>)}</div><form className="comment-form" onSubmit={event => void addComment(event, post.id)}><input aria-label="Write a comment" maxLength={2000} value={commentDrafts[post.id] ?? ""} onChange={event => setCommentDrafts(current => ({ ...current, [post.id]: event.target.value }))} placeholder="Add a comment…" /><button type="submit" disabled={busy || !(commentDrafts[post.id] ?? "").trim()}>Comment</button></form></article>)}</div>}
    </section>}</div>
  </main>;
}
