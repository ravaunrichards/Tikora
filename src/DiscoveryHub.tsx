import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './discovery-hub.css'
import { ProfileAvatar } from './ProfileAvatar'

type FeedKind = 'for_you' | 'following' | 'friends' | 'explore' | 'trending'
type FeedPagingState = { generation: number; kind: FeedKind; offset: number; hasMore: boolean; loading: boolean }
const DISCOVERY_FEED_PAGE_SIZE = 20
const DISCOVERY_FEED_MAX_OFFSET = 5000
type FeedRow = {
  post_id: string; author_id: string; username: string; display_name: string; avatar_url: string | null
  body: string; topic: string; hashtags: string[]; content_format: string; media_type: string | null
  media_path: string | null; published_at: string; likes_count: number; comments_count: number
  reposts_count: number; views_count: number; rank_score: number; media_url?: string
}
type HashtagRow = { hashtag: string; post_count: number; engagement_count: number }
type CreatorRow = { creator_id: string; username: string; display_name: string; bio: string; avatar_url: string | null; followers_count: number; is_live: boolean }
type LiveRow = { room_id: string; host_id: string; room_title: string; room_mode: string; started_at: string; host_username: string; host_display_name: string; avatar_url: string | null; viewer_count: number; gift_coins: number }
type ScheduledLiveRow = { schedule_id: string; host_id: string; title: string; description: string; category: string; cover_path: string | null; scheduled_at: string; username: string; display_name: string; avatar_url: string | null; reminder_set: boolean }
type RankingRow = { creator_id?: string; host_id?: string; gifter_id?: string; username: string; display_name: string; avatar_url: string | null; ranking_score?: number; ranking_position?: number; live_minutes?: number; gift_coins?: number; gift_count?: number }
type HubTab = 'For You' | 'Following' | 'Friends' | 'Explore' | 'Trending' | 'LIVE' | 'Hashtags' | 'Search' | 'Rankings' | 'Preferences'

function FeedCard({ post, onCreator, onFeedback }: {
  post: FeedRow; onCreator: (id: string) => void
  onFeedback: (postId: string, type: 'not_interested' | 'hide_creator') => void
}) {
  const cardRef = useRef<HTMLElement | null>(null)
  const recorded = useRef(false)

  useEffect(() => {
    const element = cardRef.current
    if (!element || !supabase || recorded.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5) || recorded.current) return
      recorded.current = true
      void supabase?.rpc('record_tikora_post_view', { p_post_id: post.post_id, p_watch_ms: 0, p_completed: false })
      observer.disconnect()
    }, { threshold: [0.5] })
    observer.observe(element)
    return () => observer.disconnect()
  }, [post.post_id])

  const reportCompletedVideo = (video: HTMLVideoElement) => {
    if (!supabase) return
    const watchMs = Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : 0
    void supabase.rpc('record_tikora_post_view', { p_post_id: post.post_id, p_watch_ms: watchMs, p_completed: true })
  }

  return (
    <article className="discovery-post-card" ref={cardRef}>
      <header className="discovery-post-header">
        <button className="discovery-creator" onClick={() => onCreator(post.author_id)}>
          <ProfileAvatar name={post.display_name} userId={post.author_id} url={post.avatar_url} />
          <span><strong>{post.display_name}</strong><small>@{post.username}</small></span>
        </button>
        <div className="discovery-post-menu">
          <button onClick={() => onFeedback(post.post_id, 'not_interested')}>Not interested</button>
          <button onClick={() => onFeedback(post.post_id, 'hide_creator')}>Hide creator</button>
        </div>
      </header>
      <p className="discovery-post-body">{post.body}</p>
      {post.media_url && post.media_type === 'video' && (
        <video className="discovery-post-media" src={post.media_url} controls playsInline preload="metadata" onEnded={(event) => reportCompletedVideo(event.currentTarget)} />
      )}
      {post.media_url && post.media_type !== 'video' && <img className="discovery-post-media" src={post.media_url} alt="Creator post" loading="lazy" />}
      {!!post.hashtags?.length && <div className="discovery-hashtag-list">{post.hashtags.map((tag) => <span key={tag}>#{tag.replace(/^#/, '')}</span>)}</div>}
      <footer className="discovery-post-metrics">
        <span>♥ {Number(post.likes_count).toLocaleString()}</span>
        <span>▢ {Number(post.comments_count).toLocaleString()}</span>
        <span>↗ {Number(post.reposts_count).toLocaleString()}</span>
        <span>◉ {Number(post.views_count).toLocaleString()}</span>
        <span>{new Date(post.published_at).toLocaleDateString()}</span>
      </footer>
    </article>
  )
}

export default function DiscoveryHub({ session, followedCreatorIds, onToggleFollow, onOpenLiveRoom, onOpenCreator, onNotify }: {
  session: Session | null
  followedCreatorIds: string[]
  onToggleFollow: (creatorId: string) => Promise<void>
  onOpenLiveRoom: (roomId: string) => void
  onOpenCreator: (creatorId: string) => void
  onNotify: (message: string) => void
}) {
  const [tab, setTab] = useState<HubTab>('For You')
    const [feedRows, setFeedRows] = useState<FeedRow[]>([])
  const [hasMoreFeed, setHasMoreFeed] = useState(false)
  const [feedAutoLoadPaused, setFeedAutoLoadPaused] = useState(false)
  const feedPagingRef = useRef<FeedPagingState>({ generation: 0, kind: 'for_you', offset: 0, hasMore: true, loading: false })
  const feedLoadMoreRef = useRef<HTMLButtonElement | null>(null)
  const [hashtags, setHashtags] = useState<HashtagRow[]>([])
  const [liveRows, setLiveRows] = useState<LiveRow[]>([])
  const [scheduledRows, setScheduledRows] = useState<ScheduledLiveRow[]>([])
  const [reminderBusyIds, setReminderBusyIds] = useState<string[]>([])
  const [creatorRows, setCreatorRows] = useState<CreatorRow[]>([])
  const [followBusyIds, setFollowBusyIds] = useState<string[]>([])
  const [searchRows, setSearchRows] = useState<FeedRow[]>([])
  const [rankingRows, setRankingRows] = useState<RankingRow[]>([])
  const [rankingType, setRankingType] = useState<'Creators' | 'Hosts' | 'Gifters'>('Creators')
  const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'year'>('week')
  const [regionFilter, setRegionFilter] = useState('')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [topics, setTopics] = useState('')
  const [region, setRegion] = useState('')
  const [regionalOptIn, setRegionalOptIn] = useState(false)
  const [personalized, setPersonalized] = useState(true)
  const [saving, setSaving] = useState(false)

  const loadFeed = useCallback(async (kind: FeedKind, append = false) => {
    const paging = feedPagingRef.current
    if (!supabase || !session) {
      if (!append) {
        paging.generation += 1
        paging.kind = kind
        paging.offset = 0
        paging.hasMore = false
        paging.loading = false
        setFeedRows([])
        setHasMoreFeed(false)
        setLoading(false)
      }
      setError('Sign in to load your personalised Tikora discovery feed.')
      return
    }

    if (append) {
      if (paging.loading || !paging.hasMore || paging.kind !== kind) return
    } else {
      paging.generation += 1
      paging.kind = kind
      paging.offset = 0
      paging.hasMore = true
      setFeedRows([])
      setHasMoreFeed(true)
      setFeedAutoLoadPaused(false)
      setError('')
    }

    const generation = paging.generation
    const offset = append ? paging.offset : 0
    paging.loading = true
    setLoading(true)

    try {
      const { data, error: rpcError } = await supabase.rpc('get_tikora_discovery_feed', {
        p_feed: kind,
        p_limit: DISCOVERY_FEED_PAGE_SIZE,
        p_offset: offset,
      })
      if (rpcError) throw rpcError

      const rows = (data ?? []) as FeedRow[]
      const hydrated = await Promise.all(rows.map(async (row) => {
        if (!row.media_path || !supabase) return row
        const { data: signed } = await supabase.storage.from('tikora-media').createSignedUrl(row.media_path, 3600)
        return signed?.signedUrl ? { ...row, media_url: signed.signedUrl } : row
      }))

      // A tab or account change invalidates any slower response from the previous feed.
      if (paging.generation !== generation) return
      setFeedRows((current) => {
        if (!append) return hydrated
        const existingIds = new Set(current.map((row) => row.post_id))
        return [...current, ...hydrated.filter((row) => !existingIds.has(row.post_id))]
      })
      const nextOffset = offset + rows.length
      paging.offset = Math.min(nextOffset, DISCOVERY_FEED_MAX_OFFSET)
      // The SQL RPC clamps offset at 5,000; stop there to avoid repeating the last page.
      paging.hasMore = rows.length === DISCOVERY_FEED_PAGE_SIZE && offset < DISCOVERY_FEED_MAX_OFFSET
      setHasMoreFeed(paging.hasMore)
      setFeedAutoLoadPaused(false)
      setError('')
    } catch (cause) {
      if (paging.generation === generation) {
        if (append) setFeedAutoLoadPaused(true)
        setError(cause instanceof Error ? cause.message : 'The discovery feed could not be loaded.')
      }
    } finally {
      if (paging.generation === generation) {
        paging.loading = false
        setLoading(false)
      }
    }
  }, [session])

  const loadHashtags = useCallback(async () => {
    if (!supabase || !session) return
    setLoading(true); setError('')
    const { data, error: rpcError } = await supabase.rpc('get_tikora_trending_hashtags', { p_days: 7, p_limit: 30 })
    setHashtags((data ?? []) as HashtagRow[]); setError(rpcError?.message ?? ''); setLoading(false)
  }, [session])

  const loadLive = useCallback(async () => {
    if (!supabase || !session) return
    setLoading(true); setError('')
    const [liveResult, scheduledResult] = await Promise.all([
      supabase.rpc('get_tikora_live_discovery', { p_limit: 30 }),
      (supabase as any).rpc('get_tikora_live_scheduled_broadcasts', { p_limit: 30 }),
    ])
    setLiveRows((liveResult.data ?? []) as LiveRow[])
    setScheduledRows((scheduledResult.data ?? []) as ScheduledLiveRow[])
    setError(liveResult.error?.message ?? scheduledResult.error?.message ?? '')
    setLoading(false)
  }, [session])

  async function toggleScheduleReminder(scheduleId: string, enabled: boolean) {
    if (!supabase || !session || reminderBusyIds.includes(scheduleId)) return
    setReminderBusyIds((current) => [...current, scheduleId])
    const { error: reminderError } = await (supabase as any).rpc('set_tikora_live_schedule_reminder', {
      p_schedule_id: scheduleId,
      p_enabled: enabled,
    })
    if (reminderError) onNotify(reminderError.message)
    else {
      setScheduledRows((current) => current.map((row) => row.schedule_id === scheduleId ? { ...row, reminder_set: enabled } : row))
      onNotify(enabled ? 'LIVE reminder enabled.' : 'LIVE reminder removed.')
    }
    setReminderBusyIds((current) => current.filter((id) => id !== scheduleId))
  }

  const loadRankings = useCallback(async () => {
    if (!supabase || !session) return
    setLoading(true); setError('')
    const rpc = rankingType === 'Creators' ? 'get_tikora_creator_rankings'
      : rankingType === 'Hosts' ? 'get_tikora_host_rankings' : 'get_tikora_gifter_rankings'
    const args = rankingType === 'Creators'
      ? { p_period: period, p_region_code: regionFilter.trim() || null, p_limit: 50 }
      : { p_period: period, p_limit: 50 }
    const { data, error: rpcError } = await supabase.rpc(rpc, args)
    setRankingRows((data ?? []) as RankingRow[]); setError(rpcError?.message ?? ''); setLoading(false)
  }, [session, rankingType, period, regionFilter])

  useEffect(() => {
    if (tab === 'For You') { void loadFeed('for_you') }
    else if (tab === 'Following') { void loadFeed('following') }
    else if (tab === 'Friends') { void loadFeed('friends') }
    else if (tab === 'Explore') { void loadFeed('explore') }
    else if (tab === 'Trending') { void loadFeed('trending') }
    else if (tab === 'Hashtags') void loadHashtags()
    else if (tab === 'LIVE') void loadLive()
    else if (tab === 'Rankings') void loadRankings()
  }, [tab, loadFeed, loadHashtags, loadLive, loadRankings])

  const activeFeedKind: FeedKind | null = tab === 'For You' ? 'for_you'
    : tab === 'Following' ? 'following'
      : tab === 'Friends' ? 'friends'
        : tab === 'Explore' ? 'explore'
          : tab === 'Trending' ? 'trending' : null

  useEffect(() => {
    const target = feedLoadMoreRef.current
    if (!activeFeedKind || !hasMoreFeed || feedAutoLoadPaused || loading || !target || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadFeed(activeFeedKind, true)
    }, { rootMargin: '480px 0px', threshold: 0 })
    observer.observe(target)
    return () => observer.disconnect()
  }, [activeFeedKind, hasMoreFeed, feedAutoLoadPaused, loading, loadFeed])

  useEffect(() => {
    if (tab !== 'Preferences' || !supabase || !session) return
    let active = true
    void (async () => {
      const [preferenceResult, accountResult] = await Promise.all([
        supabase!.from('user_recommendation_preferences').select('interest_topics,region_code,regional_rankings_opt_in').eq('user_id', session.user.id).maybeSingle(),
        supabase!.from('account_preferences').select('personalized_content').eq('user_id', session.user.id).maybeSingle(),
      ])
      if (!active) return
      setTopics((preferenceResult.data?.interest_topics ?? []).join(', '))
      setRegion(preferenceResult.data?.region_code ?? '')
      setRegionalOptIn(Boolean(preferenceResult.data?.regional_rankings_opt_in))
      setPersonalized(accountResult.data?.personalized_content ?? true)
      setError(preferenceResult.error?.message ?? accountResult.error?.message ?? '')
    })()
    return () => { active = false }
  }, [tab, session])

  async function search(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !session || !query.trim()) return
    setLoading(true); setError('')
    const [creatorResult, postResult] = await Promise.all([
      supabase.rpc('search_tikora_creators', { p_query: query.trim(), p_limit: 20 }),
      supabase.rpc('search_tikora_posts', { p_query: query.trim().replace(/^#/, ''), p_limit: 20 }),
    ])
    setCreatorRows((creatorResult.data ?? []) as CreatorRow[])
    const rows = (postResult.data ?? []) as FeedRow[]
    const hydrated = await Promise.all(rows.map(async (row) => {
      if (!row.media_path || !supabase) return row
      const { data: signed } = await supabase.storage.from('tikora-media').createSignedUrl(row.media_path, 3600)
      return signed?.signedUrl ? { ...row, media_url: signed.signedUrl } : row
    }))
    setSearchRows(hydrated)
    setError(creatorResult.error?.message ?? postResult.error?.message ?? '')
    setLoading(false)
  }

  async function toggleCreatorFollow(creatorId: string) {
    if (!session) {
      onNotify('Sign in to follow creators on Tikora.')
      return
    }
    if (creatorId === session.user.id || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(creatorId)) return
    if (followBusyIds.includes(creatorId)) return
    setFollowBusyIds((current) => [...current, creatorId])
    try {
      await onToggleFollow(creatorId)
    } catch (cause) {
      onNotify(cause instanceof Error ? cause.message : 'The follow action could not be completed.')
    } finally {
      setFollowBusyIds((current) => current.filter((id) => id !== creatorId))
    }
  }

  async function applyFeedback(postId: string, type: 'not_interested' | 'hide_creator') {
    if (!supabase || !session) { onNotify('Sign in to change your recommendations.'); return }
    const { error: rpcError } = await supabase.rpc('set_tikora_post_recommendation_feedback', { p_post_id: postId, p_feedback_type: type })
    if (rpcError) { onNotify(rpcError.message); return }
    setFeedRows((current) => current.filter((row) => row.post_id !== postId))
    setSearchRows((current) => current.filter((row) => row.post_id !== postId))
    onNotify(type === 'hide_creator' ? 'Creator hidden from your recommendations.' : 'We will show you fewer posts like this.')
  }

  async function savePreferences(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !session) return
    setSaving(true); setError('')
    const { error: rpcError } = await supabase.rpc('set_tikora_recommendation_preferences', {
      p_interest_topics: topics.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean),
      p_region_code: region.trim(),
      p_regional_rankings_opt_in: regionalOptIn,
      p_personalized_content: personalized,
    })
    setSaving(false)
    if (rpcError) setError(rpcError.message)
    else onNotify('Recommendation preferences saved.')
  }

  async function resetPreferences() {
    if (!supabase || !session) return
    setSaving(true); setError('')
    const { error: rpcError } = await supabase.rpc('reset_tikora_recommendation_preferences')
    setSaving(false)
    if (rpcError) setError(rpcError.message)
    else { setTopics(''); setRegion(''); setRegionalOptIn(false); setPersonalized(true); onNotify('Recommendation preferences reset.') }
  }

  const tabs: HubTab[] = ['For You', 'Following', 'Friends', 'Explore', 'Trending', 'LIVE', 'Hashtags', 'Search', 'Rankings', 'Preferences']
  return (
    <section className="discovery-hub">
      <header className="discovery-hub-heading">
        <div><div className="eyebrow">PERSONALISED DISCOVERY</div><h1>Discover</h1><p>Feeds, creators, LIVE rooms, hashtags and rankings powered by Tikora activity.</p></div>
      </header>
      <nav className="discovery-hub-tabs" aria-label="Discovery sections">
        {tabs.map((item) => <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}</button>)}
      </nav>
      {error && <div className="discovery-error" role="status">{error}</div>}
      {loading && <p className="discovery-loading">Loading live Tikora data…</p>}
      {['For You','Following','Friends','Explore','Trending'].includes(tab) && (
        <div className="discovery-feed">
          {feedRows.length ? feedRows.map((post) => <FeedCard key={post.post_id} post={post} onCreator={onOpenCreator} onFeedback={applyFeedback} />)
            : !loading && <div className="discovery-empty">
              <strong>{error ? 'Your feed could not be loaded' : tab === 'Following' ? 'Your Following feed is quiet' : tab === 'Friends' ? 'No mutual-friend posts yet' : 'No published posts to rank yet'}</strong>
              <p>{error ? 'Check your connection and try loading the feed again.' : 'Only real, published Tikora posts appear here. No sample content or fabricated engagement is inserted.'}</p>
              {error && activeFeedKind && <button type="button" className="discovery-load-more" onClick={() => void loadFeed(activeFeedKind)}>Retry feed</button>}
            </div>}
          {feedRows.length > 0 && hasMoreFeed && <button
            ref={feedLoadMoreRef}
            className="discovery-load-more"
            type="button"
            onClick={() => {
              setFeedAutoLoadPaused(false)
              if (activeFeedKind) void loadFeed(activeFeedKind, true)
            }}
            disabled={loading}
          >{loading ? 'Loading more posts…' : 'Load more posts'}</button>}
          {feedRows.length > 0 && !hasMoreFeed && !loading && <p className="discovery-feed-end">You are all caught up.</p>}
        </div>
      )}
      {tab === 'LIVE' && <div className="discovery-live-list">
        {liveRows.map((room) => {
          const isFollowing = followedCreatorIds.includes(room.host_id)
          const isBusy = followBusyIds.includes(room.host_id)
          return <article className="discovery-live-row" key={room.room_id}>
            <ProfileAvatar name={room.host_display_name} userId={room.host_id} url={room.avatar_url} className="discovery-live-avatar" fallbackClassName="discovery-live-avatar" />
            <div><strong>{room.room_title}</strong><small>@{room.host_username} · {room.room_mode.replaceAll('_',' ')}</small><small>{Number(room.viewer_count).toLocaleString()} viewers · {Number(room.gift_coins).toLocaleString()} gift coins</small></div>
            {room.host_id !== session?.user.id && <button
              type="button"
              className={isFollowing ? 'discovery-follow-button following' : 'discovery-follow-button'}
              aria-pressed={isFollowing}
              disabled={!session || isBusy}
              onClick={() => void toggleCreatorFollow(room.host_id)}
            >{isBusy ? 'Saving…' : isFollowing ? 'Following' : 'Follow'}</button>}
            <button type="button" onClick={() => onOpenLiveRoom(room.room_id)}>Watch LIVE</button>
          </article>
        })}
        {scheduledRows.length > 0 && <section className="discovery-upcoming-live">
          <header><div><strong>Upcoming LIVE broadcasts</strong><small>Set a reminder and join when the creator goes on air.</small></div><span>{scheduledRows.length} scheduled</span></header>
          <div className="discovery-upcoming-live-grid">
            {scheduledRows.map((schedule) => {
              const coverUrl = schedule.cover_path && supabase
                ? supabase.storage.from('tikora-live-covers').getPublicUrl(schedule.cover_path).data.publicUrl
                : null
              const reminderBusy = reminderBusyIds.includes(schedule.schedule_id)
              return <article className="discovery-upcoming-live-card" key={schedule.schedule_id}>
                {coverUrl ? <img className="discovery-upcoming-live-cover" src={coverUrl} alt="Scheduled LIVE cover" loading="lazy" /> : <div className="discovery-upcoming-live-cover discovery-upcoming-live-cover-empty">LIVE</div>}
                <div className="discovery-upcoming-live-content">
                  <strong>{schedule.title}</strong>
                  <small>{schedule.category} · {new Date(schedule.scheduled_at).toLocaleString()}</small>
                  <p>{schedule.description || 'Join this creator for an upcoming LIVE broadcast.'}</p>
                  <button type="button" className={schedule.reminder_set ? 'discovery-reminder-button active' : 'discovery-reminder-button'} disabled={!session || reminderBusy} aria-pressed={schedule.reminder_set} onClick={() => void toggleScheduleReminder(schedule.schedule_id,!schedule.reminder_set)}>{reminderBusy ? 'Saving…' : schedule.reminder_set ? 'Reminder set ✓' : 'Remind me'}</button>
                </div>
                <button type="button" className="discovery-upcoming-host" onClick={() => onOpenCreator(schedule.host_id)}><ProfileAvatar name={schedule.display_name} userId={schedule.host_id} url={schedule.avatar_url} /><span>@{schedule.username}</span></button>
              </article>
            })}
          </div>
        </section>}
        {!loading && !liveRows.length && !scheduledRows.length && <div className="discovery-empty">No public LIVE rooms or upcoming broadcasts are available right now.</div>}
      </div>}
      {tab === 'Hashtags' && <div className="discovery-hashtag-grid">
        {hashtags.map((tag) => <button key={tag.hashtag} onClick={() => { setQuery(tag.hashtag); setTab('Search') }}>
          <strong>#{tag.hashtag}</strong><small>{Number(tag.post_count).toLocaleString()} posts · {Number(tag.engagement_count).toLocaleString()} engagements</small>
        </button>)}
        {!loading && !hashtags.length && <div className="discovery-empty">Trending hashtags appear after creators publish tagged posts.</div>}
      </div>}
      {tab === 'Search' && <div className="discovery-search-panel">
        <form onSubmit={search}><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search creators, posts or hashtags" /><button type="submit" disabled={loading || !query.trim()}>Search</button></form>
        <h2>Creators</h2>
        <div className="discovery-creator-results">{creatorRows.map((creator) => {
          const isFollowing = followedCreatorIds.includes(creator.creator_id)
          const isSelf = creator.creator_id === session?.user.id
          const isBusy = followBusyIds.includes(creator.creator_id)
          return <article className="discovery-creator-result" key={creator.creator_id}>
            <button type="button" className="discovery-creator-open" onClick={() => onOpenCreator(creator.creator_id)}>
              <ProfileAvatar name={creator.display_name} userId={creator.creator_id} url={creator.avatar_url} />
              <span><strong>{creator.display_name}</strong><small>@{creator.username} · {Number(creator.followers_count).toLocaleString()} followers{creator.is_live ? ' · LIVE' : ''}</small></span>
            </button>
            {!isSelf && <button
              type="button"
              className={isFollowing ? 'discovery-follow-button following' : 'discovery-follow-button'}
              aria-pressed={isFollowing}
              disabled={!session || isBusy}
              onClick={() => void toggleCreatorFollow(creator.creator_id)}
            >{isBusy ? 'Saving…' : isFollowing ? 'Following' : 'Follow'}</button>}
          </article>
        })}</div>
        <h2>Posts</h2>
        <div className="discovery-feed">{searchRows.map((post) => <FeedCard key={post.post_id} post={post} onCreator={onOpenCreator} onFeedback={applyFeedback} />)}</div>
        {!loading && !creatorRows.length && !searchRows.length && <div className="discovery-empty">Search results will appear here when matching public creators or posts exist.</div>}
      </div>}
      {tab === 'Rankings' && <div className="discovery-rankings">
        <div className="discovery-ranking-controls">
          <select value={rankingType} onChange={(event) => setRankingType(event.target.value as typeof rankingType)}><option>Creators</option><option>Hosts</option><option>Gifters</option></select>
          <select value={period} onChange={(event) => setPeriod(event.target.value as typeof period)}><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option><option value="year">Annual</option></select>
          {rankingType === 'Creators' && <input value={regionFilter} onChange={(event) => setRegionFilter(event.target.value.toUpperCase())} placeholder="Region code (optional)" />}
        </div>
        {rankingRows.map((row, index) => {
          const creatorId = row.creator_id ?? row.host_id ?? row.gifter_id
          const isFollowing = Boolean(creatorId && followedCreatorIds.includes(creatorId))
          const isBusy = Boolean(creatorId && followBusyIds.includes(creatorId))
          return <article className="discovery-rank-row" key={creatorId ?? index}>
            <strong>#{row.ranking_position ?? index + 1}</strong>
            <ProfileAvatar name={row.display_name} userId={creatorId ?? ''} url={row.avatar_url} />
            <span><b>{row.display_name}</b><small>@{row.username}</small></span>
            <em>{rankingType === 'Creators' ? Number(row.ranking_score ?? 0).toLocaleString() + ' points' : rankingType === 'Hosts' ? Number(row.live_minutes ?? 0).toLocaleString() + ' min · ' + Number(row.gift_coins ?? 0).toLocaleString() + ' coins' : Number(row.gift_coins ?? 0).toLocaleString() + ' coins'}</em>
            {creatorId && creatorId !== session?.user.id && <button
              type="button"
              className={isFollowing ? 'discovery-follow-button following' : 'discovery-follow-button'}
              aria-pressed={isFollowing}
              disabled={!session || isBusy}
              onClick={() => void toggleCreatorFollow(creatorId)}
            >{isBusy ? 'Saving…' : isFollowing ? 'Following' : 'Follow'}</button>}
          </article>
        })}
        {!loading && !rankingRows.length && <div className="discovery-empty">No ranking activity has been recorded for this period yet.</div>}
        <p className="discovery-footnote">Regional creator rankings include only creators who opted in and selected a region. Host and gifter rankings use public LIVE activity.</p>
      </div>}
      {tab === 'Preferences' && <form className="discovery-preferences" onSubmit={savePreferences}>
        <h2>Your recommendation controls</h2>
        <label>Topics you want to see<input value={topics} onChange={(event) => setTopics(event.target.value)} placeholder="Music, gaming, comedy, lifestyle" /></label>
        <label>Region code (optional)<input value={region} onChange={(event) => setRegion(event.target.value.toUpperCase())} placeholder="JM or JM-01" maxLength={6} /></label>
        <label className="discovery-check"><input type="checkbox" checked={regionalOptIn} onChange={(event) => setRegionalOptIn(event.target.checked)} /> Include me in regional creator rankings</label>
        <label className="discovery-check"><input type="checkbox" checked={personalized} onChange={(event) => setPersonalized(event.target.checked)} /> Use my activity to personalise For You</label>
        <div className="discovery-preference-actions"><button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save preferences'}</button><button type="button" className="secondary" onClick={() => void resetPreferences()} disabled={saving}>Reset recommendations</button></div>
        <p>Views are recorded as daily per-post aggregates. “Not interested” and “Hide creator” feedback is applied server-side to future recommendations.</p>
      </form>}
      <div className="discovery-footer-note">Ranking scores use real likes, comments, reposts, views, watch time and LIVE gift/viewer activity. No placeholder rankings are generated.</div>
    </section>
  )
}
