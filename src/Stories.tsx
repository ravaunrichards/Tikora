import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import './stories.css'
import { TikoraIcon3D } from './TikoraIcon3D'
import { ProfileAvatar } from './ProfileAvatar'

type StoryRow = {
  id: string
  creator_id: string
  media_path: string
  media_type: 'image' | 'video'
  caption: string
  audience: 'public' | 'followers'
  created_at: string
  expires_at: string
}

type StoryItem = StoryRow & {
  mediaUrl: string
  creatorName: string
  creatorUsername: string
  avatarUrl: string
  initials: string
}

type StoryGroup = {
  creatorId: string
  name: string
  username: string
  avatarUrl: string
  initials: string
  stories: StoryItem[]
}

type StoryViewer = {
  viewerId: string
  displayName: string
  username: string
  avatarUrl: string
  viewedAt: string
}

type Props = {
  client: SupabaseClient | null
  userId: string | null
  onNotice: (message: string) => void
}

const MAX_STORY_BYTES = 25 * 1024 * 1024

export function Stories({ client, userId, onNotice }: Props) {
  const [stories, setStories] = useState<StoryItem[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [audience, setAudience] = useState<'public' | 'followers'>('public')
  const [creating, setCreating] = useState(false)
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null)
  const [activeStoryIndex, setActiveStoryIndex] = useState(0)
  const [storyPaused, setStoryPaused] = useState(false)
  const [storyViewersOpen, setStoryViewersOpen] = useState(false)
  const [storyViewersLoading, setStoryViewersLoading] = useState(false)
  const [storyViewers, setStoryViewers] = useState<StoryViewer[]>([])
  const [storyViewerCount, setStoryViewerCount] = useState<number | null>(null)
  const [storyViewersError, setStoryViewersError] = useState('')
  const storyViewerRequestRef = useRef(0)

  const loadStories = useCallback(async () => {
    if (!client || !userId) {
      setStories([])
      setLoading(false)
      return
    }
    setLoading(true)
    setLoadError('')
    const { data, error } = await client
      .from('creator_stories')
      .select('id, creator_id, media_path, media_type, caption, audience, created_at, expires_at')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: true })

    if (error) {
      setLoadError('Stories are not available yet. Apply migration 008 to enable them.')
      setStories([])
      setLoading(false)
      return
    }

    const rows = (data ?? []) as StoryRow[]
    const creatorIds = [...new Set(rows.map((row) => row.creator_id))]
    const profileMap = new Map<string, { name: string; username: string; avatarPath: string; avatarUrl: string }>()
    if (creatorIds.length) {
      const { data: profiles } = await client
        .from('profiles')
        .select('id, username, display_name, avatar_url, avatar_path')
        .in('id', creatorIds)
      for (const profile of (profiles ?? []) as { id: string; username: string | null; display_name: string | null; avatar_url: string | null; avatar_path: string | null }[]) {
        profileMap.set(profile.id, {
          name: profile.display_name || profile.username || 'Tikora creator',
          username: profile.username || 'creator',
          avatarPath: profile.avatar_path || '',
          avatarUrl: profile.avatar_url || '',
        })
      }
    }

    const hydrated = await Promise.all(rows.map(async (row) => {
      const profile = profileMap.get(row.creator_id)
      const [{ data: media }, avatar] = await Promise.all([
        client.storage.from('tikora-media').createSignedUrl(row.media_path, 3600),
        profile?.avatarPath
          ? client.storage.from('tikora-media').createSignedUrl(profile.avatarPath, 3600)
          : Promise.resolve({ data: null }),
      ])
      const name = profile?.name ?? 'Tikora creator'
      return {
        ...row,
        mediaUrl: media?.signedUrl ?? '',
        creatorName: name,
        creatorUsername: profile?.username ?? 'creator',
        avatarUrl: avatar.data?.signedUrl ?? profile?.avatarUrl ?? '',
        initials: name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
      }
    }))
    setStories(hydrated.filter((story) => story.mediaUrl))
    setLoading(false)
  }, [client, userId])

  useEffect(() => {
    void loadStories()
  }, [loadStories])

  useEffect(() => {
    if (!client || !userId) return
    const channel = client
      .channel('tikora-stories-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'creator_stories' }, () => {
        void loadStories()
      })
      .subscribe()
    return () => { void client.removeChannel(channel) }
  }, [client, userId, loadStories])

  const groups = useMemo<StoryGroup[]>(() => {
    const grouped = new Map<string, StoryGroup>()
    for (const story of stories) {
      const existing = grouped.get(story.creator_id)
      if (existing) {
        existing.stories.push(story)
      } else {
        grouped.set(story.creator_id, {
          creatorId: story.creator_id,
          name: story.creatorName,
          username: story.creatorUsername,
          avatarUrl: story.avatarUrl,
          initials: story.initials,
          stories: [story],
        })
      }
    }
    return [...grouped.values()]
  }, [stories])

  const activeGroupIndex = groups.findIndex((group) => group.creatorId === activeGroupId)
  const activeGroup = activeGroupIndex >= 0 ? groups[activeGroupIndex] : null
  const activeStory = activeGroup?.stories[activeStoryIndex] ?? null

  useEffect(() => {
    storyViewerRequestRef.current += 1
    setStoryPaused(false)
    setStoryViewersOpen(false)
    setStoryViewersLoading(false)
    setStoryViewers([])
    setStoryViewerCount(null)
    setStoryViewersError('')
  }, [activeStory?.id])

  async function loadActiveStoryViewers() {
    if (!client || !userId || !activeStory || activeStory.creator_id !== userId) return
    const requestId = ++storyViewerRequestRef.current
    const storyId = activeStory.id
    setStoryViewersLoading(true)
    setStoryViewersOpen(true)
    setStoryViewersError('')
    try {
      const { data, error, count } = await client
        .from('story_views')
        .select('viewer_id, viewed_at', { count: 'exact' })
        .eq('story_id', storyId)
        .order('viewed_at', { ascending: false })
        .limit(100)
      if (error) throw error
      if (requestId !== storyViewerRequestRef.current) return

      const rows = (data ?? []) as Array<{ viewer_id: string; viewed_at: string }>
      const viewerIds = [...new Set(rows.map((row) => row.viewer_id))]
      let profiles: Array<{ id: string; username: string | null; display_name: string | null; avatar_url: string | null; avatar_path: string | null }> = []
      if (viewerIds.length) {
        const result = await client
          .from('profiles')
          .select('id, username, display_name, avatar_url, avatar_path')
          .in('id', viewerIds)
        if (result.error) throw result.error
        profiles = (result.data ?? []) as typeof profiles
      }
      if (requestId !== storyViewerRequestRef.current) return

      const profileMap = new Map(profiles.map((profile) => [profile.id, profile]))
      const hydrated = await Promise.all(rows.map(async (row) => {
        const profile = profileMap.get(row.viewer_id)
        let avatarUrl = profile?.avatar_url ?? ''
        if (profile?.avatar_path) {
          const { data: avatar } = await client.storage.from('tikora-media').createSignedUrl(profile.avatar_path, 3600)
          avatarUrl = avatar?.signedUrl ?? avatarUrl
        }
        const displayName = profile?.display_name || profile?.username || 'Tikora viewer'
        return {
          viewerId: row.viewer_id,
          displayName,
          username: profile?.username || 'viewer',
          avatarUrl,
          viewedAt: row.viewed_at,
        }
      }))
      if (requestId !== storyViewerRequestRef.current) return
      setStoryViewers(hydrated)
      setStoryViewerCount(count ?? rows.length)
      setStoryViewersOpen(true)
    } catch (error) {
      if (requestId === storyViewerRequestRef.current) {
        setStoryViewersError(error instanceof Error ? error.message : 'Story viewers could not be loaded.')
        setStoryViewersOpen(true)
      }
    } finally {
      if (requestId === storyViewerRequestRef.current) setStoryViewersLoading(false)
    }
  }

  useEffect(() => {
    if (!client || !userId || !activeStory || activeStory.creator_id === userId) return
    void client.from('story_views').insert({
      story_id: activeStory.id,
      viewer_id: userId,
    }).then(({ error }) => {
      if (error && error.code !== '23505') setLoadError('This story could not be marked as viewed.')
    })
  }, [activeStory?.id, activeStory?.creator_id, client, userId])

  function openGroup(group: StoryGroup) {
    setActiveGroupId(group.creatorId)
    setActiveStoryIndex(0)
  }

  const moveStory = useCallback((direction: -1 | 1) => {
    if (!activeGroup) return
    const nextIndex = activeStoryIndex + direction
    if (nextIndex >= 0 && nextIndex < activeGroup.stories.length) {
      setActiveStoryIndex(nextIndex)
      return
    }
    const nextGroup = groups[activeGroupIndex + direction]
    if (nextGroup) {
      setActiveGroupId(nextGroup.creatorId)
      setActiveStoryIndex(direction > 0 ? 0 : nextGroup.stories.length - 1)
    } else {
      setActiveGroupId(null)
      setActiveStoryIndex(0)
    }
  }, [activeGroup, activeGroupIndex, activeStoryIndex, groups])

  useEffect(() => {
    if (!activeStory || activeStory.media_type !== 'image' || storyPaused || storyViewersOpen) return
    const timer = window.setTimeout(() => moveStory(1), 5000)
    return () => window.clearTimeout(timer)
  }, [activeStory?.id, activeStory?.media_type, storyPaused, storyViewersOpen, moveStory])

  function handleFileChange(file: File | null) {
    if (!file) return
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
    if (!allowed.includes(file.type)) {
      onNotice('Choose a JPG, PNG, WEBP, GIF, MP4 or WEBM story.')
      return
    }
    if (file.size > MAX_STORY_BYTES) {
      onNotice('Story media must be 25 MB or smaller.')
      return
    }
    setSelectedFile(file)
  }

  async function publishStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !userId) {
      onNotice('Sign in with a connected Tikora account to publish a story.')
      return
    }
    if (!selectedFile) {
      onNotice('Choose a photo or video for your story.')
      return
    }
    const extension = ({
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
    } as Record<string, string>)[selectedFile.type]
    if (!extension) return

    setCreating(true)
    const path = 'stories/' + userId + '/' + crypto.randomUUID() + '.' + extension
    try {
      const { error: uploadError } = await client.storage.from('tikora-media').upload(path, selectedFile, {
        contentType: selectedFile.type,
        cacheControl: '3600',
        upsert: false,
      })
      if (uploadError) throw uploadError

      const { error: insertError } = await client.from('creator_stories').insert({
        creator_id: userId,
        media_path: path,
        media_type: selectedFile.type.startsWith('video/') ? 'video' : 'image',
        caption: caption.trim(),
        audience,
      })
      if (insertError) {
        await client.storage.from('tikora-media').remove([path])
        throw insertError
      }

      setCreateOpen(false)
      setSelectedFile(null)
      setCaption('')
      onNotice('Your story is live for 24 hours.')
      await loadStories()
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Your story could not be published.')
    } finally {
      setCreating(false)
    }
  }

  async function deleteActiveStory() {
    if (!client || !userId || !activeStory || activeStory.creator_id !== userId) return
    const { error } = await client.from('creator_stories').delete().eq('id', activeStory.id)
    if (error) {
      onNotice('Story could not be deleted: ' + error.message)
      return
    }
    await client.storage.from('tikora-media').remove([activeStory.media_path])
    onNotice('Story deleted.')
    setActiveGroupId(null)
    await loadStories()
  }

  return (
    <section className="stories-section" aria-label="Creator stories">
      <div className="stories-heading">
        <div>
          <div className="eyebrow">MOMENTS THAT DISAPPEAR</div>
          <h2>Stories</h2>
        </div>
        <span>{loading ? 'Refreshing…' : userId ? '24-hour moments' : 'Sign in to view'}</span>
      </div>
      <div className="stories-rail">
        <button className="story-add-card" onClick={() => userId ? setCreateOpen(true) : onNotice('Sign in to add a story.')}>
          <span className="story-add-avatar">{userId ? <TikoraIcon3D name="create" size={22} /> : <TikoraIcon3D name="share" size={22} />}</span>
          <strong>Your story</strong>
          <small>{userId ? 'Add a moment' : 'Sign in'}</small>
        </button>
        {groups.map((group) => (
          <button className="story-person-card" key={group.creatorId} onClick={() => openGroup(group)}>
            <span className="story-ring">
              <ProfileAvatar name={group.name} userId={group.creatorId} url={group.avatarUrl} />
            </span>
            <strong>{group.creatorId === userId ? 'You' : group.name}</strong>
            <small>{group.stories.length} {group.stories.length === 1 ? 'story' : 'stories'}</small>
          </button>
        ))}
        {!loading && !groups.length && (
          <div className="stories-empty">{loadError || (userId ? 'No active stories yet. Share the first moment.' : 'Sign in to see stories from your community.')}</div>
        )}
      </div>

      {createOpen && (
        <div className="story-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreateOpen(false) }}>
          <form className="story-compose" onSubmit={publishStory}>
            <div className="story-modal-heading">
              <div><div className="eyebrow">CREATE A STORY</div><h3>Share a 24-hour moment.</h3></div>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close story composer">×</button>
            </div>
            <label className="story-file-picker">
              <span className="story-file-picker-label">{selectedFile ? selectedFile.name : <><TikoraIcon3D name="image" size={22} /> Choose a photo or video</>}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={(event) => handleFileChange(event.currentTarget.files?.[0] ?? null)} />
            </label>
            <label className="story-caption-label">Caption (optional)
              <textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={180} rows={3} placeholder="Add a little context…" />
            </label>
            <label className="story-caption-label">Who can see this?
              <select value={audience} onChange={(event) => setAudience(event.target.value as 'public' | 'followers')}>
                <option value="public">Everyone</option>
                <option value="followers">Followers</option>
              </select>
            </label>
            <p className="story-expiry-note">Stories expire automatically after 24 hours. Only supported image and video formats are accepted (up to 25 MB).</p>
            <button className="button button-primary full-button" type="submit" disabled={creating || !selectedFile}>{creating ? 'Publishing…' : 'Publish story'}</button>
          </form>
        </div>
      )}

      {activeGroup && activeStory && (
        <div className="story-viewer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveGroupId(null) }}>
          <div
            className="story-viewer"
            role="dialog"
            aria-modal="true"
            aria-label={activeGroup.name + ' story'}
            tabIndex={-1}
            autoFocus
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight') { event.preventDefault(); moveStory(1) }
              else if (event.key === 'ArrowLeft') { event.preventDefault(); moveStory(-1) }
              else if (event.key === 'Escape') { event.preventDefault(); if (storyViewersOpen) setStoryViewersOpen(false); else setActiveGroupId(null) }
            }}
          >
            <div className="story-viewer-progress">
              {activeGroup.stories.map((story, index) => {
                const className = index < activeStoryIndex ? 'viewed'
                  : index === activeStoryIndex
                    ? activeStory.media_type === 'image' ? storyPaused || storyViewersOpen ? 'active paused' : 'active' : 'active video'
                    : ''
                return <span key={story.id} className={className} />
              })}
            </div>
            <div className="story-viewer-top">
              <div className="story-viewer-creator">
                <ProfileAvatar name={activeGroup.name} userId={activeGroup.creatorId} url={activeGroup.avatarUrl} />
                <div><strong>{activeGroup.name}</strong><small>{new Date(activeStory.created_at).toLocaleString()}</small></div>
              </div>
              <div className="story-viewer-actions">
                {activeStory.media_type === 'image' && <button
                  type="button"
                  className="story-pause-button"
                  aria-label={storyPaused ? 'Resume story' : 'Pause story'}
                  aria-pressed={storyPaused}
                  onClick={() => setStoryPaused((value) => !value)}
                >{storyPaused ? 'Play' : 'Pause'}</button>}
                {activeStory.creator_id === userId && <>
                  <button type="button" onClick={() => void deleteActiveStory()}>Delete</button>
                  <button type="button" className="story-viewers-button" onClick={() => void loadActiveStoryViewers()} disabled={storyViewersLoading}>
                    {storyViewersLoading ? 'Loading…' : storyViewerCount === null ? 'Viewers' : 'Viewers · ' + storyViewerCount}
                  </button>
                </>}
                <button type="button" onClick={() => setActiveGroupId(null)} aria-label="Close story">×</button>
              </div>
            </div>
            <div className="story-viewer-media">
              {activeStory.media_type === 'video'
                ? <video src={activeStory.mediaUrl} controls autoPlay muted playsInline onEnded={() => moveStory(1)} />
                : <img src={activeStory.mediaUrl} alt={activeStory.caption || activeGroup.name + ' story'} />}
            </div>
            {activeStory.caption && <p className="story-viewer-caption">{activeStory.caption}</p>}
            <button className="story-nav story-nav-previous" onClick={() => moveStory(-1)} aria-label="Previous story">‹</button>
            <button className="story-nav story-nav-next" onClick={() => moveStory(1)} aria-label="Next story">›</button>
            {storyViewersOpen && activeStory.creator_id === userId && <aside className="story-viewers-panel" aria-label="Story viewers">
              <header><strong>Story viewers · {storyViewerCount ?? storyViewers.length}</strong><button type="button" onClick={() => setStoryViewersOpen(false)}>Close</button></header>
              {storyViewersLoading && <p>Loading viewers…</p>}
              {storyViewersError && <p className="story-viewers-error">{storyViewersError}</p>}
              {storyViewers.length > 0 && storyViewerCount !== null && storyViewerCount > storyViewers.length && <p>Showing the newest {storyViewers.length} of {storyViewerCount.toLocaleString()} views.</p>}
              {!storyViewersLoading && !storyViewersError && !storyViewers.length && <p>No views yet. Viewers will appear here after they open your story.</p>}
              <div className="story-viewers-list">
                {storyViewers.map((viewer) => <div className="story-viewer-entry" key={viewer.viewerId}>
                  <ProfileAvatar name={viewer.displayName} userId={viewer.viewerId} url={viewer.avatarUrl} />
                  <span><strong>{viewer.displayName}</strong><small>@{viewer.username}</small></span>
                  <time dateTime={viewer.viewedAt}>{new Date(viewer.viewedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                </div>)}
              </div>
            </aside>}
          </div>
        </div>
      )}
    </section>
  )
}
