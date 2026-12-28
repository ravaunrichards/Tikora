import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './types/database.types'
import './streambay-feature.css'

type Client = SupabaseClient<Database>
type Tab = 'discover' | 'videos' | 'shorts'
type Creator = { id: string; username: string; display_name: string; avatar_url: string | null; avatar_path: string | null }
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
      const [profileResult, mediaResult] = await Promise.all([
        db.from('profiles').select('id,username,display_name,avatar_url,avatar_path').in('id', authorIds),
        db.from('post_media_items').select('post_id,storage_path,media_type,position').in('post_id', ids)
          .eq('media_type', 'image').order('position', { ascending: true }),
      ])
      if (profileResult.error) throw profileResult.error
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
          <footer><span>Published by {selected.creator.display_name}</span><button type="button" onClick={() => { setSelected(null); onOpenStudio() }}>Create in Creator Studio</button></footer>
        </section>
      </div>}
      <footer className="streambay-footer"><span>Signed in as {displayName}{username ? ' · @' + username : ''}</span><span>StreamBay uses your existing TIKORA account and media library.</span></footer>
    </main>
  )
}
