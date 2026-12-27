import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import './stories.css'
import { TikoraIcon3D } from './TikoraIcon3D'
import { ProfileAvatar } from './ProfileAvatar'

type StatusAudience = 'public' | 'followers' | 'close_friends' | 'custom' | 'private'
type StatusTab = 'recent' | 'viewed' | 'starred' | 'muted'
type AudienceList = { id: string; name: string }
type FollowCandidate = { id: string; name: string; username: string }

type StoryRow = {
  id: string
  creator_id: string
  media_path: string
  media_type: 'image' | 'video'
  caption: string
  audience: StatusAudience
  audience_list_id: string | null
  created_at: string
  expires_at: string
  expires_in_hours: number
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
  featurePage?: boolean
  onOpenStatus?: () => void
  onBack?: () => void
}

const MAX_STORY_BYTES = 25 * 1024 * 1024

export function Stories({ client, userId, onNotice, featurePage = false, onOpenStatus, onBack }: Props) {
  const [stories, setStories] = useState<StoryItem[]>([])
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [audience, setAudience] = useState<StatusAudience>('public')
  const [audienceListId, setAudienceListId] = useState('')
  const [audienceLists, setAudienceLists] = useState<AudienceList[]>([])
  const [closeFriendsListId, setCloseFriendsListId] = useState('')
  const [manageCloseFriendsOpen, setManageCloseFriendsOpen] = useState(false)
  const [followCandidates, setFollowCandidates] = useState<FollowCandidate[]>([])
  const [closeFriendMemberIds, setCloseFriendMemberIds] = useState<string[]>([])
  const [closeFriendSelectedIds, setCloseFriendSelectedIds] = useState<string[]>([])
  const [closeFriendsBusy, setCloseFriendsBusy] = useState(false)
  const [audienceManagerListId, setAudienceManagerListId] = useState('')
  const [audienceManagerListName, setAudienceManagerListName] = useState('Close Friends')
  const [newAudienceListName, setNewAudienceListName] = useState('')
  const [statusTab, setStatusTab] = useState<StatusTab>('recent')
  const [statusSearch, setStatusSearch] = useState('')
  const [viewedStatusIds, setViewedStatusIds] = useState<string[]>([])
  const [starredStatusIds, setStarredStatusIds] = useState<string[]>([])
  const [mutedCreatorIds, setMutedCreatorIds] = useState<string[]>([])
  const [personalizationBusy, setPersonalizationBusy] = useState(false)
  const [expiresInHours, setExpiresInHours] = useState(24)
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
      .select('id, creator_id, media_path, media_type, caption, audience, audience_list_id, created_at, expires_at, expires_in_hours')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: true })

    if (error) {
      setLoadError('Status is temporarily unavailable. Please try again later.')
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
    const latestCreatedAt = (group: StoryGroup) => Math.max(...group.stories.map((item) => Date.parse(item.created_at) || 0))
    return [...grouped.values()].sort((left, right) => {
      if (left.creatorId === userId) return -1
      if (right.creatorId === userId) return 1
      return latestCreatedAt(right) - latestCreatedAt(left)
    })
  }, [stories, userId])

  const visibleGroups = useMemo(() => groups.filter((group) => !mutedCreatorIds.includes(group.creatorId)), [groups, mutedCreatorIds])
  const statusDisplayGroups = useMemo(() => {
    const query = statusSearch.trim().toLowerCase()
    return groups.map((group) => ({
      ...group,
      stories: group.stories.filter((item) => {
        if (statusTab === 'muted' && !mutedCreatorIds.includes(group.creatorId)) return false
        if (statusTab !== 'muted' && mutedCreatorIds.includes(group.creatorId)) return false
        if (statusTab === 'viewed' && !viewedStatusIds.includes(item.id)) return false
        if (statusTab === 'starred' && !starredStatusIds.includes(item.id)) return false
        if (statusTab === 'recent' && viewedStatusIds.includes(item.id)) return false
        return !query || group.name.toLowerCase().includes(query) || group.username.toLowerCase().includes(query) || item.caption.toLowerCase().includes(query)
      }),
    })).filter((group) => group.stories.length > 0)
  }, [groups, mutedCreatorIds, statusTab, viewedStatusIds, starredStatusIds, statusSearch])
  const activeGroupIndex = visibleGroups.findIndex((group) => group.creatorId === activeGroupId)
  const activeGroup = activeGroupIndex >= 0 ? visibleGroups[activeGroupIndex] : null
  const activeStory = activeGroup?.stories[activeStoryIndex] ?? null

  const loadPersonalization = useCallback(async () => {
    if (!client || !userId) {
      setAudienceLists([]); setCloseFriendsListId(''); setViewedStatusIds([]); setStarredStatusIds([]); setMutedCreatorIds([])
      return
    }
    const [listsResult, viewsResult, bookmarksResult, mutesResult] = await Promise.all([
      client.from('tikora_follow_lists').select('id, name').eq('owner_id', userId).order('name', { ascending: true }),
      client.from('story_views').select('story_id').eq('viewer_id', userId).limit(2000),
      client.from('tikora_status_bookmarks').select('story_id').eq('owner_id', userId),
      client.from('tikora_status_mutes').select('creator_id').eq('owner_id', userId),
    ])
    if (listsResult.error || viewsResult.error || bookmarksResult.error || mutesResult.error) {
      setLoadError('Some Status preferences could not be loaded. Refresh the page to try again.')
      return
    }
    const lists = (listsResult.data ?? []) as AudienceList[]
    setAudienceLists(lists)
    setCloseFriendsListId(lists.find((list) => list.name.trim().toLowerCase() === 'close friends')?.id ?? '')
    setViewedStatusIds((viewsResult.data ?? []).map((row) => row.story_id))
    setStarredStatusIds((bookmarksResult.data ?? []).map((row) => row.story_id))
    setMutedCreatorIds((mutesResult.data ?? []).map((row) => row.creator_id))
  }, [client, userId])

  const ensureCloseFriendsList = useCallback(async () => {
    if (!client || !userId) throw new Error('Sign in to manage Close Friends.')
    if (closeFriendsListId) return closeFriendsListId
    const { data: existing, error: findError } = await client.from('tikora_follow_lists').select('id').eq('owner_id', userId).ilike('name', 'close friends').maybeSingle()
    if (findError) throw findError
    if (existing?.id) { setCloseFriendsListId(existing.id); return existing.id }
    const { data: created, error: createError } = await client.from('tikora_follow_lists').insert({ owner_id: userId, name: 'Close Friends' }).select('id').single()
    if (createError) {
      const { data: raced, error: raceError } = await client.from('tikora_follow_lists').select('id').eq('owner_id', userId).ilike('name', 'close friends').maybeSingle()
      if (raceError || !raced?.id) throw createError
      setCloseFriendsListId(raced.id)
      return raced.id
    }
    if (!created?.id) throw new Error('Close Friends list could not be created.')
    setCloseFriendsListId(created.id)
    setAudienceLists((current) => current.some((list) => list.id === created.id) ? current : [...current, { id: created.id, name: 'Close Friends' }])
    return created.id
  }, [client, userId, closeFriendsListId])

  async function openAudienceListManager(targetList?: AudienceList) {
    if (!client || !userId) { onNotice('Sign in to manage audience lists.'); return }
    setCloseFriendsBusy(true)
    setManageCloseFriendsOpen(true)
    try {
      const listId = targetList?.id ?? await ensureCloseFriendsList()
      setAudienceManagerListId(listId)
      setAudienceManagerListName(targetList?.name ?? 'Close Friends')
      const [outgoing, incoming, members] = await Promise.all([
        client.from('follows').select('followed_id').eq('follower_id', userId).limit(1000),
        client.from('follows').select('follower_id').eq('followed_id', userId).limit(1000),
        client.from('tikora_follow_list_members').select('user_id').eq('list_id', listId),
      ])
      if (outgoing.error) throw outgoing.error
      if (incoming.error) throw incoming.error
      if (members.error) throw members.error
      const relatedIds = [...new Set([...(outgoing.data ?? []).map((row) => row.followed_id), ...(incoming.data ?? []).map((row) => row.follower_id)])].filter((id) => id !== userId)
      const selectedIds = (members.data ?? []).map((row) => row.user_id)
      setCloseFriendMemberIds(selectedIds)
      setCloseFriendSelectedIds(selectedIds)
      if (!relatedIds.length) { setFollowCandidates([]); return }
      const { data: profiles, error: profilesError } = await client.from('profiles').select('id, username, display_name').in('id', relatedIds).order('display_name', { ascending: true })
      if (profilesError) throw profilesError
      setFollowCandidates((profiles ?? []).map((profile) => ({ id: profile.id, name: profile.display_name || profile.username || 'Tikora user', username: profile.username || 'user' })))
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Audience list could not be loaded.')
    } finally {
      setCloseFriendsBusy(false)
    }
  }

  async function createCustomAudienceList() {
    if (!client || !userId || !newAudienceListName.trim() || closeFriendsBusy) return
    const name = newAudienceListName.trim()
    if (name.toLowerCase() === 'close friends') { onNotice('Close Friends is a reserved audience list name.'); return }
    setCloseFriendsBusy(true)
    try {
      const { data, error } = await client.from('tikora_follow_lists').insert({ owner_id: userId, name }).select('id, name').single()
      if (error) throw error
      const list = data as AudienceList
      setAudienceLists((current) => [...current.filter((item) => item.id !== list.id), list].sort((x, y) => x.name.localeCompare(y.name)))
      setAudience('custom')
      setAudienceListId(list.id)
      setNewAudienceListName('')
      onNotice('Custom Status audience created. Add the people who can view it.')
      await openAudienceListManager(list)
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Custom audience list could not be created.')
    } finally {
      setCloseFriendsBusy(false)
    }
  }

  async function saveCloseFriends() {
    if (!client || !userId || !audienceManagerListId || closeFriendsBusy) return
    setCloseFriendsBusy(true)
    try {
      const addIds = closeFriendSelectedIds.filter((id) => !closeFriendMemberIds.includes(id))
      const removeIds = closeFriendMemberIds.filter((id) => !closeFriendSelectedIds.includes(id))
      if (addIds.length) {
        const { error } = await client.from('tikora_follow_list_members').insert(addIds.map((id) => ({ list_id: audienceManagerListId, user_id: id })))
        if (error) throw error
      }
      if (removeIds.length) {
        const { error } = await client.from('tikora_follow_list_members').delete().eq('list_id', audienceManagerListId).in('user_id', removeIds)
        if (error) throw error
      }
      setCloseFriendMemberIds(closeFriendSelectedIds)
      setManageCloseFriendsOpen(false)
      onNotice(audienceManagerListName + ' audience updated.')
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Close Friends could not be saved.')
    } finally {
      setCloseFriendsBusy(false)
    }
  }

  useEffect(() => { void loadPersonalization() }, [loadPersonalization])

  async function toggleStarredStatus(story: StoryItem) {
    if (!client || !userId || personalizationBusy) return
    setPersonalizationBusy(true)
    try {
      if (starredStatusIds.includes(story.id)) {
        const { error } = await client.from('tikora_status_bookmarks').delete().eq('owner_id', userId).eq('story_id', story.id)
        if (error) throw error
        setStarredStatusIds((current) => current.filter((id) => id !== story.id))
        onNotice('Status removed from Starred.')
      } else {
        const { error } = await client.from('tikora_status_bookmarks').insert({ owner_id: userId, story_id: story.id })
        if (error && error.code !== '23505') throw error
        setStarredStatusIds((current) => current.includes(story.id) ? current : [...current, story.id])
        onNotice('Status added to Starred.')
      }
    } catch (error) { onNotice(error instanceof Error ? error.message : 'Status could not be updated.') }
    finally { setPersonalizationBusy(false) }
  }

  async function toggleMutedCreator(creatorId: string) {
    if (!client || !userId || creatorId === userId || personalizationBusy) return
    setPersonalizationBusy(true)
    try {
      if (mutedCreatorIds.includes(creatorId)) {
        const { error } = await client.from('tikora_status_mutes').delete().eq('owner_id', userId).eq('creator_id', creatorId)
        if (error) throw error
        setMutedCreatorIds((current) => current.filter((id) => id !== creatorId))
        onNotice('Status updates unmuted.')
      } else {
        const { error } = await client.from('tikora_status_mutes').insert({ owner_id: userId, creator_id: creatorId })
        if (error && error.code !== '23505') throw error
        setMutedCreatorIds((current) => current.includes(creatorId) ? current : [...current, creatorId])
        setActiveGroupId((current) => current === creatorId ? null : current)
        onNotice('Status updates muted.')
      }
    } catch (error) { onNotice(error instanceof Error ? error.message : 'Status creator preference could not be updated.') }
    finally { setPersonalizationBusy(false) }
  }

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
        setStoryViewersError(error instanceof Error ? error.message : 'Status viewers could not be loaded.')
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
      if (error && error.code !== '23505') setLoadError('This Status could not be marked as viewed.')
      else setViewedStatusIds((current) => current.includes(activeStory.id) ? current : [...current, activeStory.id])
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
    const nextGroup = visibleGroups[activeGroupIndex + direction]
    if (nextGroup) {
      setActiveGroupId(nextGroup.creatorId)
      setActiveStoryIndex(direction > 0 ? 0 : nextGroup.stories.length - 1)
    } else {
      setActiveGroupId(null)
      setActiveStoryIndex(0)
    }
  }, [activeGroup, activeGroupIndex, activeStoryIndex, visibleGroups])

  useEffect(() => {
    if (!activeStory || activeStory.media_type !== 'image' || storyPaused || storyViewersOpen) return
    const timer = window.setTimeout(() => moveStory(1), 5000)
    return () => window.clearTimeout(timer)
  }, [activeStory?.id, activeStory?.media_type, storyPaused, storyViewersOpen, moveStory])

  function handleFileChange(file: File | null) {
    if (!file) return
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
    if (!allowed.includes(file.type)) {
      onNotice('Choose a JPG, PNG, WEBP, GIF, MP4 or WEBM file for your Status.')
      return
    }
    if (file.size > MAX_STORY_BYTES) {
      onNotice('Status media must be 25 MB or smaller.')
      return
    }
    setSelectedFile(file)
  }

  async function publishStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!client || !userId) {
      onNotice('Sign in with a connected Tikora account to publish a Status.')
      return
    }
    if (!selectedFile) {
      onNotice('Choose a photo or video for your Status.')
      return
    }
    if (audience === 'custom' && !audienceListId) {
      onNotice('Choose a custom audience list before publishing.')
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
        audience_list_id: audience === 'close_friends' ? await ensureCloseFriendsList() : audience === 'custom' ? audienceListId : null,
        expires_in_hours: expiresInHours,
      })
      if (insertError) {
        await client.storage.from('tikora-media').remove([path])
        throw insertError
      }

      setCreateOpen(false)
      setSelectedFile(null)
      setCaption('')
      setAudience('public')
      setAudienceListId('')
      setExpiresInHours(24)
      onNotice('Your Status has been published.')
      await loadStories()
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Your Status could not be published.')
    } finally {
      setCreating(false)
    }
  }

  async function deleteActiveStory() {
    if (!client || !userId || !activeStory || activeStory.creator_id !== userId) return
    const { error } = await client.from('creator_stories').delete().eq('id', activeStory.id)
    if (error) {
      onNotice('Status could not be deleted: ' + error.message)
      return
    }
    await client.storage.from('tikora-media').remove([activeStory.media_path])
    onNotice('Status deleted.')
    setActiveGroupId(null)
    await loadStories()
  }

  return (
    <section className={'stories-section' + (featurePage ? ' stories-page' : '')} aria-label="Status">
      <div className="stories-heading">
        <div className="stories-heading-copy">
          <div className="eyebrow">{featurePage ? 'TIKORA · YOUR UPDATES' : 'MOMENTS THAT DISAPPEAR'}</div>
          <h2>Status</h2>
          {featurePage && <p className="status-page-intro">Share photos and videos with your community. Updates are grouped by person and play in sequence.</p>}
        </div>
        <div className="stories-heading-actions">
          <span>{loading ? 'Refreshing…' : userId ? '24-hour default' : 'Sign in to view'}</span>
          {featurePage
            ? <button type="button" className="status-page-action" onClick={() => userId ? setCreateOpen(true) : onNotice('Sign in to create a Status.')}>New Status</button>
            : <button type="button" className="status-page-action" onClick={() => onOpenStatus?.()}>View all</button>}
          {featurePage && <button type="button" className="status-page-back" onClick={() => onBack?.()}>Home</button>}
        </div>
      </div>
      {featurePage && <>
        <div className="status-tools-row">
          <div className="status-search"><span aria-hidden="true">⌕</span><input value={statusSearch} onChange={(event) => setStatusSearch(event.target.value)} placeholder="Search Status updates" aria-label="Search Status updates" /></div>
          <button type="button" className="status-page-action" onClick={() => void openAudienceListManager()}>Manage Close Friends</button>
          <form className="status-create-list" onSubmit={(event) => { event.preventDefault(); void createCustomAudienceList() }}><input value={newAudienceListName} onChange={(event) => setNewAudienceListName(event.target.value)} maxLength={40} placeholder="New audience list" aria-label="New custom audience list name" /><button type="submit" disabled={!newAudienceListName.trim() || closeFriendsBusy}>Create list</button></form>
        </div>
        <div className="status-tabs" role="tablist" aria-label="Status lists">
          {([['recent','Recent updates'],['viewed','Viewed updates'],['starred','Starred'],['muted','Muted']] as const).map(([key,label]) => <button type="button" key={key} role="tab" aria-selected={statusTab === key} className={statusTab === key ? 'active' : ''} onClick={() => setStatusTab(key)}>{label}</button>)}
        </div>
        <div className="status-updates-heading"><strong>{({recent:'Recent updates',viewed:'Viewed updates',starred:'Starred',muted:'Muted updates'} as Record<StatusTab,string>)[statusTab]}</strong><span>{statusDisplayGroups.reduce((sum,group) => sum + group.stories.length, 0)} updates</span></div>
      </>}
      <div className={featurePage ? 'stories-rail status-page-rail' : 'stories-rail'}>
        {!featurePage && <button className="story-add-card" onClick={() => userId ? setCreateOpen(true) : onNotice('Sign in to add a Status.')}>
          <span className="story-add-avatar">{userId ? <TikoraIcon3D name="create" size={22} /> : <TikoraIcon3D name="share" size={22} />}</span>
          <strong>Your Status</strong>
          <small>{userId ? 'Add an update' : 'Sign in'}</small>
        </button>}
        {(featurePage ? statusDisplayGroups : visibleGroups).map((group) => (
          <button className="story-person-card" key={group.creatorId} onClick={() => statusTab === 'muted' ? void toggleMutedCreator(group.creatorId) : openGroup(group)}>
            <span className="story-ring">
              <ProfileAvatar name={group.name} userId={group.creatorId} url={group.avatarUrl} />
            </span>
            <strong>{group.creatorId === userId ? 'You' : group.name}</strong>
            <small>{statusTab === 'muted' ? 'Tap to unmute' : group.stories.length + (group.stories.length === 1 ? ' update' : ' updates')}</small>
          </button>
        ))}
        {!loading && !(featurePage ? statusDisplayGroups : visibleGroups).length && (
          <div className="stories-empty">{loadError || (statusTab === 'muted' ? 'You have no muted Status updates.' : statusTab === 'starred' ? 'You have not starred any Status updates.' : statusTab === 'viewed' ? 'Viewed Status updates will appear here.' : userId ? 'No recent Status updates yet. Share the first moment.' : 'Sign in to see Status updates from your community.')}</div>
        )}
      </div>

      {createOpen && (
        <div className="story-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreateOpen(false) }}>
          <form className="story-compose" onSubmit={publishStory}>
            <div className="story-modal-heading">
              <div><div className="eyebrow">CREATE A STATUS</div><h3>Share a moment with your community.</h3></div>
              <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close Status composer">×</button>
            </div>
            <label className="story-file-picker">
              <span className="story-file-picker-label">{selectedFile ? selectedFile.name : <><TikoraIcon3D name="image" size={22} /> Choose a photo or video for your Status</>}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" onChange={(event) => handleFileChange(event.currentTarget.files?.[0] ?? null)} />
            </label>
            <label className="story-caption-label">Caption (optional)
              <textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={180} rows={3} placeholder="Add a little context…" />
            </label>
            <label className="story-caption-label">Who can see this Status?
              <select value={audience} onChange={(event) => { const next = event.target.value as StatusAudience; setAudience(next); if (next === 'close_friends') void ensureCloseFriendsList().catch((error) => onNotice(error instanceof Error ? error.message : 'Close Friends list could not be loaded.')) }}>
                <option value="public">Everyone</option>
                <option value="followers">Followers</option>
                <option value="close_friends">Close Friends</option>
                <option value="custom">Custom list</option>
                <option value="private">Only me</option>
              </select>
            </label>
            {audience === 'custom' && <>
              <label className="story-caption-label">Custom audience list
                <select value={audienceListId} onChange={(event) => setAudienceListId(event.target.value)}>
                  <option value="">Select a list</option>
                  {audienceLists.filter((list) => list.name.trim().toLowerCase() !== 'close friends').map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}
                </select>
              </label>
              {audienceListId && <button type="button" className="status-inline-button" onClick={() => { const list = audienceLists.find((item) => item.id === audienceListId); if (list) void openAudienceListManager(list) }}>Manage selected audience</button>}
            </>}
            {audience === 'close_friends' && <p className="story-expiry-note">Only people in your Close Friends list can view this Status. <button type="button" className="status-inline-button" onClick={() => void openAudienceListManager()}>Edit Close Friends</button></p>}
            <label className="story-caption-label">Status duration
              <select value={expiresInHours} onChange={(event) => setExpiresInHours(Number(event.target.value))}>
                <option value={1}>1 hour</option><option value={6}>6 hours</option><option value={12}>12 hours</option><option value={24}>24 hours (default)</option><option value={48}>48 hours</option><option value={168}>7 days</option>
              </select>
            </label>
            <p className="story-expiry-note">Your Status expires automatically after the selected duration. The default is 24 hours. Supported image and video formats are accepted (up to 25 MB).</p>
            <button className="button button-primary full-button" type="submit" disabled={creating || !selectedFile}>{creating ? 'Publishing…' : 'Publish Status'}</button>
          </form>
        </div>
      )}

      {manageCloseFriendsOpen && (
        <div className="story-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setManageCloseFriendsOpen(false) }}>
          <section className="story-compose status-audience-manager" role="dialog" aria-modal="true" aria-label="Manage Status audience list">
            <div className="story-modal-heading"><div><div className="eyebrow">STATUS PRIVACY</div><h3>{audienceManagerListName}</h3></div><button type="button" onClick={() => setManageCloseFriendsOpen(false)} aria-label="Close Close Friends manager">×</button></div>
            <p className="status-manager-intro">Choose people from your existing TIKORA connections. Only the selected people can see Status updates shared with {audienceManagerListName}.</p>
            {closeFriendsBusy && <p>Loading your connections…</p>}
            {!closeFriendsBusy && followCandidates.length === 0 && <p>No connections are available yet. Follow or accept connections before adding people to this list.</p>}
            <div className="status-close-friends-list">{followCandidates.map((candidate) => <label key={candidate.id} className="status-close-friend-row"><input type="checkbox" checked={closeFriendSelectedIds.includes(candidate.id)} onChange={(event) => setCloseFriendSelectedIds((current) => event.target.checked ? [...current, candidate.id] : current.filter((id) => id !== candidate.id))} /><span><strong>{candidate.name}</strong><small>@{candidate.username}</small></span></label>)}</div>
            <div className="status-manager-actions"><button type="button" className="status-page-back" onClick={() => setManageCloseFriendsOpen(false)}>Cancel</button><button type="button" className="status-page-action" disabled={closeFriendsBusy} onClick={() => void saveCloseFriends()}>{closeFriendsBusy ? 'Saving…' : 'Save audience list'}</button></div>
          </section>
        </div>
      )}

      {activeGroup && activeStory && (
        <div className="story-viewer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveGroupId(null) }}>
          <div
            className="story-viewer"
            role="dialog"
            aria-modal="true"
            aria-label={activeGroup.name + ' Status'}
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
                  aria-label={storyPaused ? 'Resume Status' : 'Pause Status'}
                  aria-pressed={storyPaused}
                  onClick={() => setStoryPaused((value) => !value)}
                >{storyPaused ? 'Play' : 'Pause'}</button>}
                {userId && <button type="button" onClick={() => void toggleStarredStatus(activeStory)} disabled={personalizationBusy}>{starredStatusIds.includes(activeStory.id) ? 'Unstar' : 'Star'}</button>}
                {activeStory.creator_id !== userId && userId && <button type="button" onClick={() => void toggleMutedCreator(activeStory.creator_id)} disabled={personalizationBusy}>{mutedCreatorIds.includes(activeStory.creator_id) ? 'Unmute' : 'Mute'}</button>}
                {activeStory.creator_id === userId && <>
                  <button type="button" onClick={() => void deleteActiveStory()}>Delete</button>
                  <button type="button" className="story-viewers-button" onClick={() => void loadActiveStoryViewers()} disabled={storyViewersLoading}>
                    {storyViewersLoading ? 'Loading…' : storyViewerCount === null ? 'Viewers' : 'Viewers · ' + storyViewerCount}
                  </button>
                </>}
                <button type="button" onClick={() => setActiveGroupId(null)} aria-label="Close Status">×</button>
              </div>
            </div>
            <div className="story-viewer-media">
              {activeStory.media_type === 'video'
                ? <video src={activeStory.mediaUrl} controls autoPlay muted playsInline onEnded={() => moveStory(1)} />
                : <img src={activeStory.mediaUrl} alt={activeStory.caption || activeGroup.name + ' Status'} />}
            </div>
            {activeStory.caption && <p className="story-viewer-caption">{activeStory.caption}</p>}
            <button className="story-nav story-nav-previous" onClick={() => moveStory(-1)} aria-label="Previous Status">‹</button>
            <button className="story-nav story-nav-next" onClick={() => moveStory(1)} aria-label="Next Status">›</button>
            {storyViewersOpen && activeStory.creator_id === userId && <aside className="story-viewers-panel" aria-label="Status viewers">
              <header><strong>Status viewers · {storyViewerCount ?? storyViewers.length}</strong><button type="button" onClick={() => setStoryViewersOpen(false)}>Close</button></header>
              {storyViewersLoading && <p>Loading viewers…</p>}
              {storyViewersError && <p className="story-viewers-error">{storyViewersError}</p>}
              {storyViewers.length > 0 && storyViewerCount !== null && storyViewerCount > storyViewers.length && <p>Showing the newest {storyViewers.length} of {storyViewerCount.toLocaleString()} views.</p>}
              {!storyViewersLoading && !storyViewersError && !storyViewers.length && <p>No views yet. Viewers will appear here after they view your Status.</p>}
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
