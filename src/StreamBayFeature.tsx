import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './types/database.types'
import './streambay-feature.css'

type Client = SupabaseClient<Database>
type Tab = 'discover' | 'videos' | 'shorts'
type Creator = { id: string; username: string; display_name: string; avatar_url: string | null; avatar_path: string | null }
type StreamComment = { id: string; body: string; created_at: string; authorName: string; username: string }
type PostRow = {
  id: string
  author_id: string
  body: string
  content_format: string
  media_path: string | null
  media_url: string | null
  media_type: string | null
  published_at: string | null
  created_at: string
}
type StreamItem = PostRow & {
  mediaUrl: string
  thumbnailUrl: string | null
  viewerLiked: boolean
  viewerBookmarked: boolean
  viewerReposted: boolean
  creator: Creator
}
type Props = {
  client: Client | null
  userId: string | null
  displayName: string
  username: string
  avatarUrl: string | null
  onClose: () => void
  onOpenStudio: () => void
  onGoLive: () => void
  onNotify: (message: string) => void
}
function safeHttpsUrl(value: string | null | undefined): string | null {
  if (!value) return null
  try { const url = new URL(value); return url.protocol === 'https:' ? url.toString() : null } catch { return null }
}
function timeLabel(value: string | null) {
  if (!value) return 'Recently published'
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Recently published'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}
export default function StreamBayFeature({ client, userId, displayName, username, avatarUrl, onClose, onOpenStudio, onGoLive, onNotify }: Props) {
  const [items, setItems] = useState<StreamItem[]>([])
  const [tab, setTab] = useState<Tab>('discover')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<StreamItem | null>(null)
  const [comments, setComments] = useState<StreamComment[]>([])
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentDraft, setCommentDraft] = useState('')
  const [commentSaving, setCommentSaving] = useState(false)
  const [commentsError, setCommentsError] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const notifyRef = useRef(onNotify)
  const reportedViews = useRef(new Set<string>())
  const reportedCompletions = useRef(new Set<string>())
  useEffect(() => { notifyRef.current = onNotify }, [onNotify])

  const load = useCallback(async (quiet = false) => {
    if (!client || !userId) {
      setItems([]); setLoading(false); setError('Sign in to TIKORA to watch and publish on StreamBay.'); return
    }
    if (quiet) setRefreshing(true); else setLoading(true)
    setError('')
    try {
      const db = client as any
      const result = await db.from('posts')
        .select('id,author_id,body,content_format,media_path,media_url,media_type,published_at,created_at')
        .eq('status', 'published').eq('visibility', 'public').eq('media_type', 'video')
        .order('published_at', { ascending: false, nullsFirst: false }).limit(36)
      if (result.error) throw result.error
      const rows = (result.data ?? []) as PostRow[]
      if (!rows.length) { setItems([]); return }
      const authorIds = [...new Set(rows.map((row) => row.author_id))]
      const ids = rows.map((row) => row.id)
      const [profileResult, mediaResult, likesResult, bookmarksResult, repostsResult] = await Promise.all([
        db.from('profiles').select('id,username,display_name,avatar_url,avatar_path').in('id', authorIds),
        db.from('post_media_items').select('post_id,storage_path,media_type,position').in('post_id', ids)
          .eq('media_type', 'image').order('position', { ascending: true }),
        db.from('post_likes').select('post_id').eq('user_id', userId).in('post_id', ids),
        db.from('post_bookmarks').select('post_id').eq('user_id', userId).in('post_id', ids),
        db.from('post_reposts').select('post_id').eq('user_id', userId).in('post_id', ids),
      ])
      const actionError = profileResult.error ?? likesResult.error ?? bookmarksResult.error ?? repostsResult.error
      if (actionError) throw actionError
      const likedIds = new Set((likesResult.data ?? []).map((row: { post_id: string }) => row.post_id))
      const bookmarkedIds = new Set((bookmarksResult.data ?? []).map((row: { post_id: string }) => row.post_id))
      const repostedIds = new Set((repostsResult.data ?? []).map((row: { post_id: string }) => row.post_id))
      const creators = new Map<string, Creator>()
      await Promise.all(((profileResult.data ?? []) as Creator[]).map(async (profile) => {
        let signedAvatar = safeHttpsUrl(profile.avatar_url)
        if (profile.avatar_path) {
          const signed = await client.storage.from('tikora-media').createSignedUrl(profile.avatar_path, 3600)
          if (!signed.error && signed.data?.signedUrl) signedAvatar = signed.data.signedUrl
        }
        creators.set(profile.id, { ...profile, avatar_url: signedAvatar })
      }))
      const thumbnails = new Map<string, string>()
      if (!mediaResult.error) {
        const firstImageByPost = new Map<string, string>()
        for (const media of mediaResult.data ?? []) if (!firstImageByPost.has(media.post_id)) firstImageByPost.set(media.post_id, media.storage_path)
        await Promise.all([...firstImageByPost.entries()].map(async ([postId, path]) => {
          const signed = await client.storage.from('tikora-media').createSignedUrl(path, 3600)
          if (!signed.error && signed.data?.signedUrl) thumbnails.set(postId, signed.data.signedUrl)
        }))
      }
      const mapped = await Promise.all(rows.map(async (row) => {
        let mediaUrl: string | null = null
        if (row.media_path) {
          const signed = await client.storage.from('tikora-media').createSignedUrl(row.media_path, 3600)
          if (!signed.error) mediaUrl = signed.data.signedUrl
        }
        if (!mediaUrl) mediaUrl = safeHttpsUrl(row.media_url)
        const creator = creators.get(row.author_id)
        if (!mediaUrl || !creator) return null
        return { ...row, mediaUrl, thumbnailUrl: thumbnails.get(row.id) ?? null,
          viewerLiked: likedIds.has(row.id),
          viewerBookmarked: bookmarkedIds.has(row.id),
          viewerReposted: repostedIds.has(row.id),
          creator } satisfies StreamItem
      }))
      setItems(mapped.filter((item): item is StreamItem => Boolean(item)))
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'StreamBay could not load videos.'
      setError(message)
      if (quiet) notifyRef.current('StreamBay refresh failed: ' + message)
    } finally { setLoading(false); setRefreshing(false) }
  }, [client, userId])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!selected) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelected(null) }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selected])
  function openVideo(item: StreamItem) {
    setSelected(item)
    if (!client || reportedViews.current.has(item.id)) return
    reportedViews.current.add(item.id)
    void Promise.resolve(client.rpc('record_tikora_post_view', { p_post_id: item.id, p_watch_ms: 0, p_completed: false }))
      .then(({ error: viewError }) => { if (viewError) reportedViews.current.delete(item.id) })
      .catch(() => reportedViews.current.delete(item.id))
  }

  function reportPlaybackCompleted(item: StreamItem, video: HTMLVideoElement) {
    if (!client || reportedCompletions.current.has(item.id)) return
    reportedCompletions.current.add(item.id)
    const watchMs = Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : 0
    void Promise.resolve(client.rpc('record_tikora_post_view', { p_post_id: item.id, p_watch_ms: watchMs, p_completed: true }))
      .then(({ error: viewError }) => { if (viewError) reportedCompletions.current.delete(item.id) })
      .catch(() => reportedCompletions.current.delete(item.id))
  }

  useEffect(() => {
    if (!selected || !client) {
      setComments([])
      setCommentsLoading(false)
      setCommentsError('')
      return
    }
    let cancelled = false
    setComments([])
    setCommentsLoading(true)
    setCommentsError('')
    setCommentDraft('')
    const loadComments = async () => {
      try {
        const db = client as any
        const result = await db.from('comments')
          .select('id,post_id,author_id,body,created_at')
          .eq('post_id', selected.id)
          .order('created_at', { ascending: true })
          .limit(30)
        if (result.error) throw result.error
        const rows = result.data ?? []
        const authorIds = [...new Set(rows.map((row: { author_id: string }) => row.author_id))]
        const profiles = authorIds.length
          ? await db.from('profiles').select('id,display_name,username').in('id', authorIds)
          : { data: [], error: null }
        if (profiles.error) throw profiles.error
        const creators = new Map<string, { display_name: string; username: string }>()
        for (const profile of profiles.data ?? []) creators.set(profile.id, profile)
        const mapped: StreamComment[] = rows.map((row: { id: string; author_id: string; body: string; created_at: string }) => {
          const author = creators.get(row.author_id)
          return { id: row.id, body: row.body, created_at: row.created_at, authorName: author?.display_name || 'TIKORA creator', username: author?.username || '' }
        })
        if (!cancelled) setComments(mapped)
      } catch (cause) {
        if (!cancelled) setCommentsError(cause instanceof Error ? cause.message : 'Comments could not be loaded.')
      } finally {
        if (!cancelled) setCommentsLoading(false)
      }
    }
    void loadComments()
    return () => { cancelled = true }
  }, [client, selected?.id])

  async function togglePostAction(action: 'like' | 'bookmark' | 'repost') {
    if (!client || !userId || !selected) return
    const table = action === 'like' ? 'post_likes' : action === 'bookmark' ? 'post_bookmarks' : 'post_reposts'
    const field = action === 'like' ? 'viewerLiked' : action === 'bookmark' ? 'viewerBookmarked' : 'viewerReposted'
    const active = Boolean(selected[field])
    const db = client as any
    const result = active
      ? await db.from(table).delete().eq('post_id', selected.id).eq('user_id', userId)
      : await db.from(table).insert({ post_id: selected.id, user_id: userId })
    if (result.error) { notifyRef.current(result.error.message); return }
    const next = { ...selected, [field]: !active }
    setSelected(next)
    setItems((current) => current.map((item) => item.id === selected.id ? next : item))
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !userId || !selected || commentSaving) return
    const body = commentDraft.trim()
    if (!body || body.length > 2000) return
    setCommentSaving(true)
    try {
      const db = client as any
      const result = await db.from('comments')
        .insert({ post_id: selected.id, author_id: userId, body })
        .select('id,post_id,author_id,body,created_at')
        .single()
      if (result.error) throw result.error
      setComments((current) => [...current, {
        id: result.data.id, body: result.data.body, created_at: result.data.created_at,
        authorName: displayName, username,
      }])
      setCommentDraft('')
      notifyRef.current('Comment published.')
    } catch (cause) {
      notifyRef.current(cause instanceof Error ? cause.message : 'Comment could not be published.')
    } finally {
      setCommentSaving(false)
    }
  }

  async function shareSelectedVideo() {
    if (!selected) return
    const url = window.location.origin + '/post/' + selected.id
    try {
      if (navigator.share) await navigator.share({ title: selected.body.trim() || 'StreamBay video', url })
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); notifyRef.current('Video link copied.') }
      else notifyRef.current('Sharing is not available in this browser.')
    } catch { /* The user may dismiss the native share sheet. */ }
  }

  const visibleItems = useMemo(() => {
    const term = query.trim().toLowerCase()
    return items.filter((item) => {
      const isShort = item.content_format === 'short_video'
      const tabMatch = tab === 'discover' || (tab === 'shorts' ? isShort : !isShort)
      return tabMatch && (!term || [item.body, item.creator.display_name, item.creator.username].join(' ').toLowerCase().includes(term))
    })
  }, [items, query, tab])
  return (
    <main className="streambay-page">
      <header className="streambay-header">
        <div className="streambay-brand-row">
          <button type="button" className="streambay-back" onClick={onClose} aria-label="Back to TIKORA">‹</button>
          <div className="streambay-brand-mark" aria-hidden="true"><span>▶</span></div>
          <div className="streambay-brand-copy"><strong>StreamBay</strong><small>Video entertainment</small></div>
          <span className="streambay-member"><span className="streambay-live-dot" /> TIKORA connected</span>
        </div>
        <div className="streambay-heading">
          <div><span className="streambay-eyebrow">WATCH · CREATE · GO LIVE</span><h1>Your video destination.</h1><p>Explore public creator videos and Shorts from the TIKORA community.</p></div>
          <div className="streambay-actions"><button type="button" className="streambay-button streambay-button-quiet" onClick={onGoLive}>● Go LIVE</button><button type="button" className="streambay-button streambay-button-primary" onClick={onOpenStudio}>＋ Publish video</button></div>
        </div>
        <div className="streambay-toolbar">
          <nav className="streambay-tabs" aria-label="StreamBay video categories">
            <button type="button" className={tab === 'discover' ? 'active' : ''} onClick={() => setTab('discover')}>Discover</button>
            <button type="button" className={tab === 'videos' ? 'active' : ''} onClick={() => setTab('videos')}>Videos</button>
            <button type="button" className={tab === 'shorts' ? 'active' : ''} onClick={() => setTab('shorts')}>Shorts</button>
          </nav>
          <div className="streambay-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search videos or creators" aria-label="Search videos or creators" /></div>
          <button type="button" className="streambay-refresh" disabled={refreshing || loading} onClick={() => void load(true)}>{refreshing ? 'Refreshing…' : '↻ Refresh'}</button>
        </div>
      </header>
      <section className="streambay-content">
        <div className="streambay-viewer-context">
          <div className="streambay-viewer-avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : <span>{(displayName || 'T').slice(0, 1).toUpperCase()}</span>}</div>
          <div><strong>{displayName}</strong><small>@{username || 'tikora-creator'} · Your TIKORA account</small></div>
          <button type="button" onClick={onOpenStudio}>Open Creator Studio <span>→</span></button>
        </div>
        {loading ? <div className="streambay-state"><span className="streambay-spinner" /><strong>Loading public videos…</strong><small>Loading published community videos from TIKORA.</small></div>
          : error ? <div className="streambay-state streambay-state-error"><strong>StreamBay could not load</strong><p>{error}</p><button type="button" onClick={() => void load()}>Try again</button></div>
          : visibleItems.length ? (
            <div className={'streambay-grid' + (tab === 'shorts' ? ' streambay-grid-shorts' : '')}>
              {visibleItems.map((item) => <article className="streambay-card" key={item.id}>
                <button type="button" className="streambay-card-media" onClick={() => openVideo(item)} aria-label={'Watch ' + (item.body || 'creator video')}>
                  {item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" loading="lazy" /> : <span className="streambay-art"><i>▶</i><small>{item.content_format === 'short_video' ? 'SHORTS' : 'VIDEO'}</small></span>}
                  <span className="streambay-card-play">▶</span>
                </button>
                <div className="streambay-card-info"><div className="streambay-creator-avatar">
                  {item.creator.avatar_url ? <img src={item.creator.avatar_url} alt="" loading="lazy" /> : <span>{item.creator.display_name.slice(0, 1).toUpperCase()}</span>}
                </div><div className="streambay-card-copy"><strong>{item.body.trim() || 'Untitled video'}</strong><span>{item.creator.display_name} · {timeLabel(item.published_at || item.created_at)}</span><small>{item.content_format === 'short_video' ? 'Shorts' : 'Video'}</small></div></div>
              </article>)}
            </div>
          ) : <div className="streambay-state"><div className="streambay-empty-art">▶</div><strong>{query ? 'No matching videos' : tab === 'shorts' ? 'No public Shorts yet' : 'No public videos yet'}</strong><small>{query ? 'Try another title or creator name.' : 'Published public videos from TIKORA creators will appear here.'}</small><button type="button" onClick={onOpenStudio}>Publish your first video</button></div>}
      </section>
      {selected && <div className="streambay-player-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}>
        <section className="streambay-player-dialog" role="dialog" aria-modal="true" aria-label="StreamBay video player">
          <header><div><strong>{selected.body.trim() || 'Untitled video'}</strong><small>{selected.creator.display_name} · {timeLabel(selected.published_at || selected.created_at)}</small></div><button type="button" onClick={() => setSelected(null)} aria-label="Close video">×</button></header>
          <video key={selected.id} src={selected.mediaUrl} poster={selected.thumbnailUrl ?? undefined} controls playsInline preload="metadata" onEnded={(event) => reportPlaybackCompleted(selected, event.currentTarget)} />
          <section className="streambay-player-actions" aria-label="Video actions">
            <button type="button" aria-pressed={selected.viewerLiked} className={selected.viewerLiked ? 'active' : ''} onClick={() => void togglePostAction('like')}>♥ {selected.viewerLiked ? 'Liked' : 'Like'}</button>
            <button type="button" aria-pressed={selected.viewerBookmarked} className={selected.viewerBookmarked ? 'active' : ''} onClick={() => void togglePostAction('bookmark')}>▣ {selected.viewerBookmarked ? 'Saved' : 'Save'}</button>
            <button type="button" aria-pressed={selected.viewerReposted} className={selected.viewerReposted ? 'active' : ''} onClick={() => void togglePostAction('repost')}>↗ {selected.viewerReposted ? 'Reposted' : 'Repost'}</button>
            <button type="button" onClick={() => void shareSelectedVideo()}>Share</button>
            <button type="button" className="streambay-studio-link" onClick={() => { setSelected(null); onOpenStudio() }}>Create in Creator Studio</button>
          </section>
          <section className="streambay-comments" aria-label="Video comments">
            <h3>Comments</h3>
            {commentsLoading ? <small>Loading comments…</small> : commentsError ? <small role="alert">{commentsError}</small> : comments.length ? comments.map((comment) => (
              <article key={comment.id} className="streambay-comment">
                <strong>{comment.authorName}{comment.username ? <small> @{comment.username}</small> : null}</strong>
                <p>{comment.body}</p>
                <time>{timeLabel(comment.created_at)}</time>
              </article>
            )) : <small>No comments yet. Start the conversation.</small>}
            <form className="streambay-comment-form" onSubmit={submitComment}>
              <input value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} maxLength={2000} placeholder="Add a comment…" aria-label="Add a comment" />
              <button type="submit" disabled={!commentDraft.trim() || commentSaving}>{commentSaving ? 'Posting…' : 'Comment'}</button>
            </form>
          </section>
          <footer className="streambay-player-credit"><span>Published by {selected.creator.display_name}</span></footer>
        </section>
      </div>}
      <footer className="streambay-footer"><span>Signed in as {displayName}{username ? ' · @' + username : ''}</span><span>StreamBay uses your existing TIKORA account and media library.</span></footer>
    </main>
  )
}
