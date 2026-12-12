import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type Creator = { id: string; username: string; display_name: string; bio: string; avatar_url: string | null };
type DiscoverPost = { id: string; author_id: string; content: string; created_at: string; media_url: string | null; media_type: "image" | "video" | null };
type DiscoverPostWithAuthor = DiscoverPost & { author: Creator | null };

type Props = { client: SupabaseClient; userId: string };

export function DiscoveryHub({ client, userId }: Props) {
  const [term, setTerm] = useState("");
  const [creators, setCreators] = useState<Creator[]>([]);
  const [posts, setPosts] = useState<DiscoverPostWithAuthor[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [searched, setSearched] = useState(false);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);

  const discover = useCallback(async (searchTerm = "") => {
    setLoading(true);
    setNotice("");
    const safeTerm = searchTerm.trim().replace(/[,%_\\]/g, "").slice(0, 60);
    let creatorQuery = client.from("profiles")
      .select("id,username,display_name,bio,avatar_url")
      .eq("account_status", "active")
      .neq("id", userId)
      .order("created_at", { ascending: false })
      .limit(12);
    let postQuery = client.from("posts")
      .select("id,author_id,content,created_at,media_url,media_type")
      .eq("visibility", "public")
      .order("created_at", { ascending: false })
      .limit(20);
    if (safeTerm) {
      creatorQuery = creatorQuery.or(`username.ilike.%${safeTerm}%,display_name.ilike.%${safeTerm}%`);
      postQuery = postQuery.ilike("content", `%${safeTerm}%`);
    }
    const [creatorResult, postResult, followsResult, blocksResult] = await Promise.all([
      creatorQuery,
      postQuery,
      client.from("follows").select("following_id").eq("follower_id", userId),
      client.from("user_blocks").select("blocked_id").eq("blocker_id", userId)
    ]);
    if (creatorResult.error) setNotice(creatorResult.error.message);
    if (postResult.error) setNotice(postResult.error.message);
    if (followsResult.error) setNotice(followsResult.error.message);
    if (blocksResult.error) setNotice(blocksResult.error.message);
    setFollowingIds(((followsResult.data ?? []) as { following_id: string }[]).map(row => row.following_id));
    setBlockedIds(((blocksResult.data ?? []) as { blocked_id: string }[]).map(row => row.blocked_id));
    const foundCreators = (creatorResult.data ?? []) as Creator[];
    const foundPosts = (postResult.data ?? []) as DiscoverPost[];
    const authorIds = [...new Set(foundPosts.map(post => post.author_id))];
    const authorResult = authorIds.length
      ? await client.from("profiles").select("id,username,display_name,bio,avatar_url").in("id", authorIds).eq("account_status", "active")
      : { data: [], error: null };
    if (authorResult.error) setNotice(authorResult.error.message);
    const authors = new Map(((authorResult.data ?? []) as Creator[]).map(author => [author.id, author]));
    setCreators(foundCreators);
    setPosts(foundPosts.filter(post => authors.has(post.author_id)).map(post => ({ ...post, author: authors.get(post.author_id) ?? null })));
    setSearched(Boolean(safeTerm));
    setLoading(false);
  }, [client, userId]);

  useEffect(() => { void discover(); }, [discover]);

  async function toggleFollow(creatorId: string) {
    const isFollowing = followingIds.includes(creatorId);
    const result = isFollowing
      ? await client.from("follows").delete().eq("follower_id", userId).eq("following_id", creatorId)
      : await client.from("follows").insert({ follower_id: userId, following_id: creatorId });
    if (result.error) setNotice(result.error.message);
    else {
      setFollowingIds(current => isFollowing ? current.filter(id => id !== creatorId) : [...current, creatorId]);
      setNotice(isFollowing ? "You unfollowed this creator." : "You are now following this creator.");
    }
  }

  async function toggleBlock(creatorId: string) {
    const isBlocked = blockedIds.includes(creatorId);
    if (isBlocked && !window.confirm("Unblock this creator?")) return;
    if (!isBlocked && !window.confirm("Block this creator? Their profile and content will be hidden from you, and yours from them.")) return;
    const result = isBlocked
      ? await client.from("user_blocks").delete().eq("blocker_id", userId).eq("blocked_id", creatorId)
      : await client.from("user_blocks").insert({ blocker_id: userId, blocked_id: creatorId });
    if (result.error) setNotice(result.error.message);
    else {
      setBlockedIds(current => isBlocked ? current.filter(id => id !== creatorId) : [...current, creatorId]);
      setCreators(current => current.filter(creator => creator.id !== creatorId));
      setNotice(isBlocked ? "Creator unblocked." : "Creator blocked. Their profile and content are now hidden.");
    }
  }

  return <section className="social-main discovery-main">
    <div className="feed-heading"><div><p className="eyebrow">FIND YOUR COMMUNITY</p><h1>Discover</h1><p className="muted">Find active creators and explore public posts across TIKORA.</p></div></div>
    <form className="discovery-search" onSubmit={event => { event.preventDefault(); void discover(term); }}>
      <label htmlFor="discovery-term">Search creators and public posts</label>
      <div><input id="discovery-term" value={term} onChange={event => setTerm(event.target.value)} maxLength={60} placeholder="Try a username, creator or topic" /><button type="submit" disabled={loading}>Search</button></div>
    </form>
    {notice && <p className="form-message" role="status">{notice}</p>}
    <div className="discovery-section"><div className="discovery-section-heading"><h2>{searched ? "Creators matching your search" : "Recently joined creators"}</h2><span>{creators.length} results</span></div>
      {loading ? <p className="muted">Searching TIKORA…</p> : creators.length === 0 ? <p className="muted">No matching creators yet.</p> : <div className="creator-grid">{creators.map(creator => <article className="creator-card" key={creator.id}>{creator.avatar_url ? <img className="avatar avatar-image" src={creator.avatar_url} alt="" /> : <span className="avatar">{(creator.display_name || "T").slice(0,1).toUpperCase()}</span>}<strong>{creator.display_name}</strong><span>@{creator.username}</span><p>{creator.bio || "Creator on TIKORA"}</p><button type="button" onClick={() => void toggleFollow(creator.id)}>{followingIds.includes(creator.id) ? "Following · Unfollow" : "Follow"}</button><button type="button" className="creator-block-button" onClick={() => void toggleBlock(creator.id)}>Block</button></article>)}</div>}
    </div>
    <div className="discovery-section"><div className="discovery-section-heading"><h2>{searched ? "Public posts matching your search" : "Explore public posts"}</h2><span>{posts.length} posts</span></div>
      {loading ? <p className="muted">Loading public posts…</p> : posts.length === 0 ? <p className="muted">No public posts to show.</p> : <div className="discovery-post-grid">{posts.map(post => <article className="discovery-post" key={post.id}><div className="post-author"><span className="avatar">{(post.author?.display_name || "T").slice(0,1).toUpperCase()}</span><div><strong>{post.author?.display_name}</strong><span>@{post.author?.username}</span></div></div>{post.media_url && (post.media_type === "video" ? <video src={post.media_url} controls playsInline preload="metadata" /> : <img src={post.media_url} alt="Public creator post" loading="lazy" />)}<p>{post.content}</p><time>{new Date(post.created_at).toLocaleDateString()}</time></article>)}</div>}
    </div>
  </section>;
}
