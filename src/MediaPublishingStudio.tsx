import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './types/database.types'
import MediaVideoEditor from './MediaVideoEditor'
import MediaPhotoEditor from './MediaPhotoEditor'
import LicensedMusicPicker from './LicensedMusicPicker'
import './media-publishing.css'

type Client = SupabaseClient<Database>
type Format = 'text' | 'photo' | 'carousel' | 'short_video' | 'long_video'
type Visibility = 'public' | 'followers' | 'private'
type MediaItem = { id?: string; storage_path: string; media_type: 'image' | 'video'; mime_type: string; size_bytes: number; position: number }
type DraftRow = { id: string; caption: string; content_format: Format; visibility: Visibility; created_at: string; soundtrack_path: string | null; subtitle_path: string | null; licensed_music_track_ids: string[]; media: MediaItem[] }
type PostRow = { id: string; body: string; visibility: Visibility; status: 'published' | 'scheduled'; scheduled_at: string | null; created_at: string; media_path: string | null; media_type: 'image' | 'video' | null; content_format: Format; soundtrack_path: string | null; subtitle_path: string | null }
type LicensedTrack = { id: string; title: string; mainArtists?: string[]; length?: number; bpm?: number }
type PlaylistRow = { id: string; name: string; description: string; visibility: Visibility; created_at: string }
type PlaylistItemRow = { id: string; playlist_id: string; post_id: string; position: number }

const MAX_UPLOAD_BYTES = 250 * 1024 * 1024
const MAX_PHOTOS = 10
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm'])
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm',
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a',
  'audio/aac': 'aac', 'audio/x-aac': 'aac', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav',
  'audio/ogg': 'ogg', 'audio/webm': 'webm', 'text/vtt': 'vtt',
}

function base64(value: string) {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary)
}

function hashtagsFrom(caption: string) {
  return [...new Set((caption.match(/#[\p{L}\p{N}_]{1,64}/gu) ?? []).map((tag) => tag.slice(1).toLowerCase()))]
}

function mentionedHandles(caption: string) {
  return [...new Set((caption.match(/@([a-zA-Z0-9_]{3,24})/g) ?? []).map((tag) => tag.slice(1).toLowerCase()))]
}

async function uploadMedia(client: Client, file: File, path: string, onProgress: (value: number) => void) {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('This file exceeds Tikora’s 250 MB upload limit.')
  const contentType = file.type || (path.toLowerCase().endsWith('.vtt') ? 'text/vtt' : 'application/octet-stream')
  if (file.size <= 6 * 1024 * 1024) {
    const { error } = await client.storage.from('tikora-media').upload(path, file, {
      contentType, cacheControl: '3600', upsert: false,
    })
    if (error) throw error
    onProgress(100)
    return
  }

  const { data: { session }, error: sessionError } = await client.auth.getSession()
  if (sessionError || !session?.access_token) throw new Error('Sign in again before uploading large media.')
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!supabaseUrl || !publicKey) throw new Error('Tikora storage configuration is missing.')
  const parsedUrl = new URL(supabaseUrl)
  const projectRef = parsedUrl.hostname.split('.')[0]
  const endpoint = parsedUrl.hostname.endsWith('.supabase.co')
    ? 'https://' + projectRef + '.storage.supabase.co/storage/v1/upload/resumable'
    : supabaseUrl.replace(/\/$/, '') + '/storage/v1/upload/resumable'
  const metadata = [
    ['bucketName', 'tikora-media'],
    ['objectName', path],
    ['contentType', contentType],
    ['cacheControl', '3600'],
  ].map(([key, value]) => key + ' ' + base64(value)).join(',')
  const created = await fetch(endpoint, {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + session.access_token,
      apikey: publicKey,
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(file.size),
      'Upload-Metadata': metadata,
      'x-upsert': 'false',
    },
  })
  if (!created.ok) throw new Error('Resumable upload could not start (' + created.status + ').')
  const location = created.headers.get('Location')
  if (!location) throw new Error('Storage did not return a resumable upload URL.')
  const uploadUrl = new URL(location, endpoint).toString()
  const chunkSize = 6 * 1024 * 1024
  let offset = 0
  while (offset < file.size) {
    const chunk = file.slice(offset, Math.min(offset + chunkSize, file.size))
    let response: Response | null = null
    let lastError: Error | null = null
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        response = await fetch(uploadUrl, {
          method: 'PATCH',
          headers: {
            authorization: 'Bearer ' + session.access_token,
            apikey: publicKey,
            'Tus-Resumable': '1.0.0',
            'Upload-Offset': String(offset),
            'Content-Type': 'application/offset+octet-stream',
          },
          body: chunk,
        })
        if (response.ok) break
        lastError = new Error('Storage chunk upload failed (' + response.status + ').')
        if (response.status !== 409 && response.status < 500) break
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Network interrupted during upload.')
      }
      await new Promise((resolve) => window.setTimeout(resolve, 800 * (attempt + 1)))
    }
    if (!response?.ok) throw lastError ?? new Error('Media upload failed.')
    const nextOffset = Number(response.headers.get('Upload-Offset'))
    offset = Number.isFinite(nextOffset) && nextOffset > offset ? nextOffset : offset + chunk.size
    onProgress(Math.min(100, Math.round((offset / file.size) * 100)))
  }
}

type Props = { client: Client | null; userId: string | null; onNotice: (message: string) => void }

export default function MediaPublishingStudio({ client, userId, onNotice }: Props) {
  const [format, setFormat] = useState<Format>('photo')
  const [visibility, setVisibility] = useState<Visibility>('public')
  const [caption, setCaption] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [voiceoverFile, setVoiceoverFile] = useState<File | null>(null)
  const [licensedMusicTrack, setLicensedMusicTrack] = useState<LicensedTrack | null>(null)
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null)
  const [scheduledAt, setScheduledAt] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [drafts, setDrafts] = useState<DraftRow[]>([])
  const [posts, setPosts] = useState<PostRow[]>([])
  const [playlists, setPlaylists] = useState<PlaylistRow[]>([])
  const [playlistItems, setPlaylistItems] = useState<PlaylistItemRow[]>([])
  const [newPlaylistName, setNewPlaylistName] = useState('')
  const [newPlaylistVisibility, setNewPlaylistVisibility] = useState<Visibility>('public')
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('')
  const [selectedPostId, setSelectedPostId] = useState('')
  const [activeTab, setActiveTab] = useState<'compose' | 'drafts' | 'manage' | 'collections'>('compose')
  const [loading, setLoading] = useState(false)

  const isVideoFormat = format === 'short_video' || format === 'long_video'
  const canUseMedia = format !== 'text'
  const imageFiles = useMemo(() => files.filter((file) => file.type.startsWith('image/')), [files])
  const previewUrls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files])

  useEffect(() => () => previewUrls.forEach((url) => URL.revokeObjectURL(url)), [previewUrls])

  const loadLibrary = useCallback(async () => {
    if (!client || !userId) { setDrafts([]); setPosts([]); setPlaylists([]); setPlaylistItems([]); return }
    setLoading(true)
    const db = client as any
    const [draftResult, postResult, mediaResult, playlistResult] = await Promise.all([
      db.from('post_drafts').select('id,caption,content_format,visibility,created_at,soundtrack_path,subtitle_path,licensed_music_track_ids').eq('owner_id', userId).order('updated_at', { ascending: false }).limit(30),
      db.from('posts').select('id,body,visibility,status,scheduled_at,created_at,media_path,media_type,content_format,soundtrack_path,subtitle_path').eq('author_id', userId).order('created_at', { ascending: false }).limit(50),
      db.from('post_draft_media_items').select('id,draft_id,storage_path,media_type,mime_type,size_bytes,position').eq('owner_id', userId).order('position', { ascending: true }),
      db.from('creator_playlists').select('id,name,description,visibility,created_at').eq('owner_id', userId).order('updated_at', { ascending: false }).limit(50),
    ])
    if (draftResult.error || postResult.error || mediaResult.error || playlistResult.error) {
      onNotice('Your publishing library could not be refreshed: ' + (draftResult.error?.message || postResult.error?.message || mediaResult.error?.message || playlistResult.error?.message))
      setLoading(false)
      return
    }
    const mediaByDraft = new Map<string, MediaItem[]>()
    for (const item of mediaResult.data ?? []) {
      const items = mediaByDraft.get(item.draft_id) ?? []
      items.push(item)
      mediaByDraft.set(item.draft_id, items)
    }
    setDrafts((draftResult.data ?? []).map((draft: any) => ({ ...draft, media: mediaByDraft.get(draft.id) ?? [] })))
    setPosts((postResult.data ?? []) as PostRow[])
    const nextPlaylists = (playlistResult.data ?? []) as PlaylistRow[]
    setPlaylists(nextPlaylists)
    if (!selectedPlaylistId && nextPlaylists[0]) setSelectedPlaylistId(nextPlaylists[0].id)
    const playlistIds = nextPlaylists.map((playlist) => playlist.id)
    if (playlistIds.length) {
      const { data: itemRows, error: itemError } = await db.from('creator_playlist_items').select('id,playlist_id,post_id,position').in('playlist_id', playlistIds).order('position', { ascending: true })
      if (itemError) { onNotice('Collection items could not be loaded: ' + itemError.message); setPlaylistItems([]) }
      else setPlaylistItems((itemRows ?? []) as PlaylistItemRow[])
    } else setPlaylistItems([])
    setLoading(false)
  }, [client, userId, onNotice, selectedPlaylistId])

  useEffect(() => { void loadLibrary() }, [loadLibrary])

  function selectFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ''
    if (!selected.length) return
    if (selected.some((file) => !IMAGE_TYPES.has(file.type) && !VIDEO_TYPES.has(file.type))) {
      onNotice('Use JPG, PNG, WebP, GIF, MP4 or WebM files.')
      return
    }
    if (selected.some((file) => file.size > MAX_UPLOAD_BYTES)) {
      onNotice('Each media file must be 250 MB or smaller.')
      return
    }
    if (selected.some((file) => VIDEO_TYPES.has(file.type)) && (selected.length !== 1 || !isVideoFormat)) {
      onNotice('A video post contains one video. Choose a video format first.')
      return
    }
    if (isVideoFormat && (selected.length !== 1 || !VIDEO_TYPES.has(selected[0].type))) {
      onNotice('Choose one MP4 or WebM video for this post.')
      return
    }
    if (!isVideoFormat && selected.some((file) => !IMAGE_TYPES.has(file.type))) {
      onNotice('Photo and carousel posts accept image files only.')
      return
    }
    if (selected.length > MAX_PHOTOS) {
      onNotice('A photo carousel can contain up to 10 photos.')
      return
    }
    setFiles(selected)
    if (selected.length > 1) setFormat('carousel')
    else if (selected[0].type.startsWith('video/')) setFormat((current) => current === 'long_video' ? 'long_video' : 'short_video')
    else setFormat('photo')
  }

  function resetComposer() {
    setCaption('')
    setFiles([])
    setScheduledAt('')
    setVoiceoverFile(null)
    setLicensedMusicTrack(null)
    setSubtitleFile(null)
    setVisibility('public')
    setFormat('photo')
    setProgress(0)
  }

  async function resolveMentions(text: string) {
    const handles = mentionedHandles(text)
    if (!handles.length || !client) return []
    const db = client as any
    const { data, error } = await db.from('profiles').select('id,username').in('username', handles)
    if (error) throw error
    return (data ?? []).map((profile: { id: string }) => profile.id)
  }

  async function uploadSelected(folder: 'posts' | 'drafts') {
    if (!client || !userId) throw new Error('Sign in to publish content.')
    const uploaded: MediaItem[] = []
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index]
      const path = folder + '/' + userId + '/' + crypto.randomUUID() + '.' + EXTENSIONS[file.type]
      await uploadMedia(client, file, path, (value) => setProgress(Math.round(((index + value / 100) / files.length) * 100)))
      uploaded.push({
        storage_path: path,
        media_type: file.type.startsWith('video/') ? 'video' : 'image',
        mime_type: file.type,
        size_bytes: file.size,
        position: index,
      })
    }
    return uploaded
  }

  async function saveDraft() {
    if (!client || !userId) { onNotice('Sign in to save creator drafts.'); return }
    if (busy) return
    setBusy(true)
    setProgress(0)
    let uploaded: MediaItem[] = []
    let soundtrackPath: string | null = null
    let subtitlePath: string | null = null
    try {
      uploaded = await uploadSelected('drafts')
      if (voiceoverFile) {
        soundtrackPath = 'drafts/' + userId + '/' + crypto.randomUUID() + '.' + EXTENSIONS[voiceoverFile.type]
        await uploadMedia(client, voiceoverFile, soundtrackPath, () => undefined)
      }
      if (subtitleFile) {
        subtitlePath = 'drafts/' + userId + '/' + crypto.randomUUID() + '.vtt'
        await uploadMedia(client, subtitleFile, subtitlePath, () => undefined)
      }
      const mentioned = await resolveMentions(caption)
      const db = client as any
      const { data: draft, error } = await db.from('post_drafts').insert({
        owner_id: userId, caption, content_format: format, visibility,
        hashtags: hashtagsFrom(caption), mentioned_user_ids: mentioned, soundtrack_path: soundtrackPath, subtitle_path: subtitlePath, licensed_music_track_ids: licensedMusicTrack ? [licensedMusicTrack.id] : [], updated_at: new Date().toISOString(),
      }).select('id,caption,content_format,visibility,created_at').single()
      if (error) throw error
      if (uploaded.length) {
        const { error: mediaError } = await db.from('post_draft_media_items').insert(uploaded.map((item) => ({ ...item, draft_id: draft.id, owner_id: userId })))
        if (mediaError) {
          await db.from('post_drafts').delete().eq('id', draft.id)
          throw mediaError
        }
      }
      resetComposer()
      setActiveTab('drafts')
      await loadLibrary()
      onNotice('Draft saved to your Tikora publishing library.')
    } catch (error) {
      if (client) {
        const cleanupPaths = [...uploaded.map((item) => item.storage_path)]
        if (typeof soundtrackPath !== 'undefined' && soundtrackPath) cleanupPaths.push(soundtrackPath)
        if (typeof subtitlePath !== 'undefined' && subtitlePath) cleanupPaths.push(subtitlePath)
        if (cleanupPaths.length) await client.storage.from('tikora-media').remove(cleanupPaths)
      }
      onNotice('Draft could not be saved: ' + (error instanceof Error ? error.message : 'Please try again.'))
    } finally { setBusy(false); setProgress(0) }
  }

  async function createPost(media: MediaItem[], sourceDraftId?: string, soundtrackPath: string | null = null, subtitlePath: string | null = null, licensedTrackIds: string[] = []) {
    if (!client || !userId) throw new Error('Sign in to publish content.')
    const db = client as any
    const mentions = await resolveMentions(caption)
    const first = media[0]
    const when = scheduledAt ? new Date(scheduledAt) : null
    if (scheduledAt && (!when || !Number.isFinite(when.getTime()) || when.getTime() <= Date.now())) {
      throw new Error('Choose a future publishing date and time.')
    }
    const status = when ? 'scheduled' : 'published'
    const { data: post, error } = await db.from('posts').insert({
      author_id: userId,
      body: caption.trim(),
      topic: 'Creator',
      visibility,
      media_path: first?.storage_path ?? null,
      media_type: first?.media_type ?? null,
      soundtrack_path: soundtrackPath,
      subtitle_path: subtitlePath,
      licensed_music_track_ids: licensedTrackIds,
      content_format: format,
      status,
      scheduled_at: when?.toISOString() ?? null,
      published_at: when ? null : new Date().toISOString(),
      hashtags: hashtagsFrom(caption),
      mentioned_user_ids: mentions,
    }).select('id').single()
    if (error) throw error
    if (media.length) {
      const { error: mediaError } = await db.from('post_media_items').insert(media.map((item) => ({
        post_id: post.id, owner_id: userId, storage_path: item.storage_path,
        media_type: item.media_type, mime_type: item.mime_type, size_bytes: item.size_bytes, position: item.position,
      })))
      if (mediaError) {
        await db.from('posts').delete().eq('id', post.id)
        throw mediaError
      }
    }
    if (sourceDraftId) await db.from('post_drafts').delete().eq('id', sourceDraftId).eq('owner_id', userId)
    return status
  }

  async function publish() {
    if (!client || !userId) { onNotice('Sign in to publish to Tikora.'); return }
    if (!caption.trim() && files.length === 0 && !voiceoverFile) { onNotice('Add a caption, select media or attach an audio track before publishing.'); return }
    if (busy) return
    setBusy(true)
    setProgress(0)
    let uploaded: MediaItem[] = []
    let soundtrackPath: string | null = null
    let subtitlePath: string | null = null
    try {
      uploaded = await uploadSelected('posts')
      if (voiceoverFile) {
        soundtrackPath = 'posts/' + userId + '/' + crypto.randomUUID() + '.' + EXTENSIONS[voiceoverFile.type]
        await uploadMedia(client, voiceoverFile, soundtrackPath, () => undefined)
      }
      if (subtitleFile) {
        subtitlePath = 'posts/' + userId + '/' + crypto.randomUUID() + '.vtt'
        await uploadMedia(client, subtitleFile, subtitlePath, () => undefined)
      }
      const status = await createPost(uploaded, undefined, soundtrackPath, subtitlePath, licensedMusicTrack ? [licensedMusicTrack.id] : [])
      resetComposer()
      await loadLibrary()
      onNotice(status === 'scheduled' ? 'Your post is scheduled. Tikora will publish it automatically.' : 'Your content has been published.')
    } catch (error) {
      if (client) {
        const cleanupPaths = [...uploaded.map((item) => item.storage_path)]
        if (typeof soundtrackPath !== 'undefined' && soundtrackPath) cleanupPaths.push(soundtrackPath)
        if (typeof subtitlePath !== 'undefined' && subtitlePath) cleanupPaths.push(subtitlePath)
        if (cleanupPaths.length) await client.storage.from('tikora-media').remove(cleanupPaths)
      }
      onNotice('Publishing failed: ' + (error instanceof Error ? error.message : 'Please try again.'))
    } finally { setBusy(false); setProgress(0) }
  }

  async function publishDraft(draft: DraftRow) {
    if (!client || !userId || busy) return
    setBusy(true)
    const copiedPaths: string[] = []
    try {
      setCaption(draft.caption)
      setFormat(draft.content_format)
      setVisibility(draft.visibility)
      const db = client as any
      const { data: mentionsData, error: mentionsError } = await db.from('profiles').select('id,username').in('username', mentionedHandles(draft.caption))
      if (mentionsError) throw mentionsError
      const mentions = (mentionsData ?? []).map((profile: { id: string }) => profile.id)
      let soundtrackPath = draft.soundtrack_path
      let subtitlePath = draft.subtitle_path
      if (soundtrackPath?.startsWith('drafts/')) {
        const extension = soundtrackPath.split('.').pop() || 'mp3'
        const destination = 'posts/' + userId + '/' + crypto.randomUUID() + '.' + extension
        const { error } = await client.storage.from('tikora-media').copy(soundtrackPath, destination)
        if (error) throw error
        copiedPaths.push(destination)
        soundtrackPath = destination
      }
      if (subtitlePath?.startsWith('drafts/')) {
        const destination = 'posts/' + userId + '/' + crypto.randomUUID() + '.vtt'
        const { error } = await client.storage.from('tikora-media').copy(subtitlePath, destination)
        if (error) throw error
        copiedPaths.push(destination)
        subtitlePath = destination
      }
      const first = draft.media[0]
      const { data: post, error } = await db.from('posts').insert({
        author_id: userId, body: draft.caption.trim(), topic: 'Creator', visibility: draft.visibility,
        media_path: first?.storage_path ?? null, media_type: first?.media_type ?? null,
        soundtrack_path: soundtrackPath, subtitle_path: subtitlePath,
        licensed_music_track_ids: draft.licensed_music_track_ids ?? [],
        content_format: draft.content_format, status: 'published', published_at: new Date().toISOString(),
        hashtags: hashtagsFrom(draft.caption), mentioned_user_ids: mentions,
      }).select('id').single()
      if (error) throw error
      if (draft.media.length) {
        const { error: mediaError } = await db.from('post_media_items').insert(draft.media.map((item) => ({
          post_id: post.id, owner_id: userId, storage_path: item.storage_path,
          media_type: item.media_type, mime_type: item.mime_type, size_bytes: item.size_bytes, position: item.position,
        })))
        if (mediaError) { await db.from('posts').delete().eq('id', post.id); throw mediaError }
      }
      await db.from('post_drafts').delete().eq('id', draft.id).eq('owner_id', userId)
      const oldSupportPaths = [draft.soundtrack_path, draft.subtitle_path].filter((path): path is string => Boolean(path))
      if (oldSupportPaths.length) await client.storage.from('tikora-media').remove(oldSupportPaths)
      await loadLibrary()
      onNotice('Draft published successfully.')
    } catch (error) {
      if (copiedPaths.length) await client.storage.from('tikora-media').remove(copiedPaths)
      onNotice('Draft could not be published: ' + (error instanceof Error ? error.message : 'Please try again.'))
    } finally { setBusy(false) }
  }

  async function deleteDraft(draft: DraftRow) {
    if (!client || !userId || busy) return
    setBusy(true)
    try {
      const db = client as any
      const { error } = await db.from('post_drafts').delete().eq('id', draft.id).eq('owner_id', userId)
      if (error) throw error
      const supportPaths = [draft.soundtrack_path, draft.subtitle_path].filter((path): path is string => Boolean(path))
      const allPaths = [...draft.media.map((item) => item.storage_path), ...supportPaths]
      if (allPaths.length) await client.storage.from('tikora-media').remove(allPaths)
      await loadLibrary()
      onNotice('Draft deleted.')
    } catch (error) { onNotice('Draft could not be deleted: ' + (error instanceof Error ? error.message : 'Please try again.')) }
    finally { setBusy(false) }
  }

  async function deletePost(post: PostRow) {
    if (!client || !userId || busy) return
    if (!window.confirm('Delete this post and its uploaded media? This cannot be undone.')) return
    setBusy(true)
    try {
      const db = client as any
      const { data: media } = await db.from('post_media_items').select('storage_path').eq('post_id', post.id)
      const paths = [...new Set([post.media_path, post.soundtrack_path, post.subtitle_path, ...(media ?? []).map((item: { storage_path: string }) => item.storage_path)].filter(Boolean))]
      const { error } = await db.from('posts').delete().eq('id', post.id).eq('author_id', userId)
      if (error) throw error
      if (paths.length) await client.storage.from('tikora-media').remove(paths)
      await loadLibrary()
      onNotice('Post and its media were deleted.')
    } catch (error) { onNotice('Post could not be deleted: ' + (error instanceof Error ? error.message : 'Please try again.')) }
    finally { setBusy(false) }
  }

  async function createPlaylist() {
    if (!client || !userId || busy) return
    const name = newPlaylistName.trim()
    if (!name) { onNotice('Enter a collection name.'); return }
    setBusy(true)
    try {
      const { data, error } = await (client as any).from('creator_playlists').insert({
        owner_id: userId, name, visibility: newPlaylistVisibility,
      }).select('id').single()
      if (error) throw error
      setNewPlaylistName('')
      setSelectedPlaylistId(data.id)
      await loadLibrary()
      onNotice('Collection created.')
    } catch (error) { onNotice('Collection could not be created: ' + (error instanceof Error ? error.message : 'Please try again.')) }
    finally { setBusy(false) }
  }

  async function addPostToPlaylist() {
    if (!client || !selectedPlaylistId || !selectedPostId || busy) return
    setBusy(true)
    try {
      const currentCount = playlistItems.filter((item) => item.playlist_id === selectedPlaylistId).length
      const { error } = await (client as any).from('creator_playlist_items').insert({
        playlist_id: selectedPlaylistId, post_id: selectedPostId, position: currentCount,
      })
      if (error) throw error
      setSelectedPostId('')
      await loadLibrary()
      onNotice('Post added to collection.')
    } catch (error) { onNotice('Post could not be added: ' + (error instanceof Error ? error.message : 'Please try again.')) }
    finally { setBusy(false) }
  }

  async function removePlaylistItem(item: PlaylistItemRow) {
    if (!client || busy) return
    setBusy(true)
    try {
      const { error } = await (client as any).from('creator_playlist_items').delete().eq('id', item.id)
      if (error) throw error
      await loadLibrary()
      onNotice('Post removed from collection.')
    } catch (error) { onNotice('Collection item could not be removed: ' + (error instanceof Error ? error.message : 'Please try again.')) }
    finally { setBusy(false) }
  }

  async function deletePlaylist(playlist: PlaylistRow) {
    if (!client || busy || !window.confirm('Delete this collection? Your posts will not be deleted.')) return
    setBusy(true)
    try {
      const { error } = await (client as any).from('creator_playlists').delete().eq('id', playlist.id).eq('owner_id', userId)
      if (error) throw error
      await loadLibrary()
      onNotice('Collection deleted. The posts remain on your profile.')
    } catch (error) { onNotice('Collection could not be deleted: ' + (error instanceof Error ? error.message : 'Please try again.')) }
    finally { setBusy(false) }
  }

  async function changeVisibility(post: PostRow) {
    if (!client || busy) return
    const next: Visibility = post.visibility === 'public' ? 'followers' : post.visibility === 'followers' ? 'private' : 'public'
    setBusy(true)
    try {
      const { error } = await (client as any).from('posts').update({ visibility: next }).eq('id', post.id).eq('author_id', userId)
      if (error) throw error
      await loadLibrary()
      onNotice('Post visibility changed to ' + next + '.')
    } catch (error) { onNotice('Visibility could not be changed: ' + (error instanceof Error ? error.message : 'Please try again.')) }
    finally { setBusy(false) }
  }

  return (
    <section className="media-publishing page-stack">
      <header className="media-publishing-header">
        <div><div className="eyebrow">TIKORA CONTENT WORKSPACE</div><h2>Publishing Studio</h2><p>Upload real media, save drafts, schedule posts and manage published content.</p></div>
        <span className="period-chip">Private storage · audience controls</span>
      </header>
      {!userId && <div className="studio-note">Sign in to upload, save drafts or publish content to your account.</div>}
      <nav className="media-publishing-tabs" aria-label="Publishing workspace">
        {(['compose','drafts','manage','collections'] as const).map((tab) => <button type="button" key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => setActiveTab(tab)}>{tab === 'compose' ? 'Create' : tab === 'drafts' ? 'Drafts' : tab === 'manage' ? 'Your posts' : 'Collections'}</button>)}
      </nav>
      {activeTab === 'compose' && <div className="media-compose-grid">
        <form className="panel-card media-compose-card" onSubmit={(event) => { event.preventDefault(); void publish() }}>
          <div className="eyebrow">CREATE A POST</div><h3>Share something new.</h3>
          <label className="field-label">Content format</label>
          <select className="text-field" value={format} onChange={(event) => { setFormat(event.target.value as Format); setFiles([]) }}>
            <option value="text">Text post</option><option value="photo">Photo post</option><option value="carousel">Photo carousel</option><option value="short_video">Short-form video</option><option value="long_video">Long-form video</option>
          </select>
          <label className="field-label" htmlFor="media-publishing-caption">Caption and description</label>
          <textarea id="media-publishing-caption" className="text-area" rows={5} maxLength={2200} value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Write a caption. Add #hashtags and @mentions." />
          <div className="media-caption-meta"><span>{caption.length}/2200 characters</span><span>{hashtagsFrom(caption).length} hashtags · {mentionedHandles(caption).length} mentions</span></div>
          {voiceoverFile && <div className="media-support-preview"><strong>{licensedMusicTrack ? 'Licensed music track:' : 'Voiceover / original audio:'}</strong> {licensedMusicTrack ? licensedMusicTrack.title + ' · ' + (licensedMusicTrack.mainArtists ?? []).join(', ') : voiceoverFile.name}</div>}
          {subtitleFile && <div className="media-support-preview"><strong>Subtitles:</strong> {subtitleFile.name}</div>}
          <LicensedMusicPicker disabled={busy} onNotice={onNotice} onSelect={(file, track) => { setVoiceoverFile(file); setLicensedMusicTrack(track) }} />
          <div className="media-support-pickers">
            <label className="media-publishing-picker"><strong>Add voiceover or original audio</strong><small>MP3, M4A, AAC, WAV, OGG or WebM · owned/licensed audio only</small><input type="file" accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/m4a,audio/aac,audio/x-aac,audio/wav,audio/x-wav,audio/wave,audio/ogg,audio/webm" onChange={(event) => { const file = event.currentTarget.files?.[0] ?? null; event.currentTarget.value = ''; if (file && !EXTENSIONS[file.type]) { onNotice('Choose a supported audio file.'); return } setVoiceoverFile(file); setLicensedMusicTrack(null) }} /></label>
            <label className="media-publishing-picker"><strong>Add subtitle track</strong><small>WebVTT (.vtt) captions</small><input type="file" accept=".vtt,text/vtt" onChange={(event) => { const file = event.currentTarget.files?.[0] ?? null; event.currentTarget.value = ''; if (file && file.type !== 'text/vtt' && !file.name.toLowerCase().endsWith('.vtt')) { onNotice('Choose a WebVTT subtitle file.'); return } setSubtitleFile(file) }} /></label>
          </div>
          {canUseMedia && <label className="media-publishing-picker"><strong>{files.length ? files.length + ' file(s) selected' : isVideoFormat ? 'Choose a video' : format === 'carousel' ? 'Choose up to 10 photos' : 'Choose a photo'}</strong><small>{isVideoFormat ? 'MP4 or WebM · up to 250 MB' : 'JPG, PNG, WebP or GIF'}</small><input type="file" multiple={format === 'carousel'} accept={isVideoFormat ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp,image/gif'} onChange={selectFiles} /></label>}
          {previewUrls.length > 0 && <div className="media-compose-previews">{previewUrls.map((url, index) => <div className="media-compose-preview" key={url}>{files[index]?.type.startsWith('video/') ? <video src={url} controls playsInline /> : <img src={url} alt={'Selected media ' + (index + 1)} />}<small>{files[index]?.name}</small></div>)}</div>}
          {isVideoFormat && <MediaVideoEditor sourceFile={files.find((file) => file.type.startsWith('video/')) ?? null} onExport={(file) => { setFiles([file]) }} onNotice={onNotice} />}
          {!isVideoFormat && imageFiles.length > 0 && <MediaPhotoEditor files={imageFiles} onExport={(index, file) => setFiles((current) => current.map((item) => item === imageFiles[index] ? file : item))} onNotice={onNotice} />}
          <label className="field-label">Who can see this?</label>
          <select className="text-field" value={visibility} onChange={(event) => setVisibility(event.target.value as Visibility)}><option value="public">Everyone</option><option value="followers">Followers</option><option value="private">Only me</option></select>
          <label className="field-label" htmlFor="media-schedule">Schedule publishing (optional)</label>
          <input id="media-schedule" className="text-field" type="datetime-local" value={scheduledAt} min={new Date(Date.now() + 60000).toISOString().slice(0,16)} onChange={(event) => setScheduledAt(event.target.value)} />
          <div className="media-publishing-actions">
            <button type="button" className="button button-outline" disabled={!userId || busy} onClick={() => void saveDraft()}>Save draft</button>
            <button type="submit" className="button button-primary" disabled={!userId || busy || (!caption.trim() && !files.length)}>{busy ? 'Uploading… ' + progress + '%' : scheduledAt ? 'Schedule post' : 'Publish now'}</button>
          </div>
          {busy && <div className="media-upload-progress" role="status"><span style={{ width: progress + '%' }} /></div>}
          <p className="studio-note">Large video files use authenticated 6 MB resumable upload chunks. Uploaded audio is creator-supplied original/licensed audio; subtitle tracks accept WebVTT. Tikora exports edited media files locally and stores the uploaded result. Server-side transcoding and adaptive streaming require the separately provisioned media worker.</p>
        </form>
        <aside className="panel-card media-publishing-side">
          <div className="eyebrow">CONTENT CHECKLIST</div><h3>Before you publish</h3>
          <ul><li>Use media you own or are authorised to share.</li><li>Confirm your audience setting.</li><li>Tag creators using their Tikora username.</li><li>Check your upload preview before publishing.</li></ul>
          <div className="media-publishing-stats"><div><strong>{drafts.length}</strong><span>Saved drafts</span></div><div><strong>{posts.filter((post) => post.status === 'published').length}</strong><span>Published</span></div><div><strong>{posts.filter((post) => post.status === 'scheduled').length}</strong><span>Scheduled</span></div></div>
        </aside>
      </div>}
      {activeTab === 'drafts' && <section className="panel-card media-library-panel">
        <div className="section-heading-row compact"><div><div className="eyebrow">YOUR WORK IN PROGRESS</div><h3>Saved drafts</h3></div><button className="button button-outline" type="button" onClick={() => void loadLibrary()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button></div>
        {drafts.length === 0 && <div className="studio-empty">No saved drafts yet.</div>}
        {drafts.map((draft) => <article className="media-library-row" key={draft.id}>
          <div><strong>{draft.content_format.replace('_',' ')}</strong><p>{draft.caption || 'No caption yet'}</p><small>{draft.media.length} media file(s) · {new Date(draft.created_at).toLocaleString()}</small></div>
          <div className="media-library-actions"><button type="button" className="button button-primary" disabled={busy} onClick={() => void publishDraft(draft)}>Publish</button><button type="button" className="button button-outline" disabled={busy} onClick={() => void deleteDraft(draft)}>Delete</button></div>
        </article>)}
      </section>}
      {activeTab === 'collections' && <section className="panel-card media-library-panel">
        <div className="section-heading-row compact"><div><div className="eyebrow">PLAYLISTS & COLLECTIONS</div><h3>Organise your creator content</h3></div><button className="button button-outline" type="button" onClick={() => void loadLibrary()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button></div>
        <form className="media-collection-create" onSubmit={(event) => { event.preventDefault(); void createPlaylist() }}>
          <input className="text-field" value={newPlaylistName} onChange={(event) => setNewPlaylistName(event.target.value)} maxLength={80} placeholder="New collection name" />
          <select className="text-field" value={newPlaylistVisibility} onChange={(event) => setNewPlaylistVisibility(event.target.value as Visibility)}><option value="public">Public</option><option value="followers">Followers</option><option value="private">Only me</option></select>
          <button className="button button-primary" type="submit" disabled={busy || !newPlaylistName.trim()}>Create collection</button>
        </form>
        {playlists.length > 0 && <div className="media-collection-add">
          <select className="text-field" value={selectedPlaylistId} onChange={(event) => setSelectedPlaylistId(event.target.value)}>{playlists.map((playlist) => <option key={playlist.id} value={playlist.id}>{playlist.name}</option>)}</select>
          <select className="text-field" value={selectedPostId} onChange={(event) => setSelectedPostId(event.target.value)}><option value="">Choose one of your posts</option>{posts.filter((post) => post.status === 'published').map((post) => <option key={post.id} value={post.id}>{post.body.slice(0,70) || post.content_format}</option>)}</select>
          <button className="button button-outline" type="button" onClick={() => void addPostToPlaylist()} disabled={busy || !selectedPostId}>Add post</button>
        </div>}
        {playlists.length === 0 && <div className="studio-empty">Create your first playlist or collection.</div>}
        {playlists.map((playlist) => <article className="media-library-row" key={playlist.id}>
          <div><strong>{playlist.name}</strong><p>{playlist.visibility} · {playlistItems.filter((item) => item.playlist_id === playlist.id).length} posts</p><small>Created {new Date(playlist.created_at).toLocaleString()}</small>
            {playlistItems.filter((item) => item.playlist_id === playlist.id).map((item) => <div className="media-collection-item" key={item.id}><span>{posts.find((post) => post.id === item.post_id)?.body.slice(0,90) || 'Creator post'}</span><button type="button" disabled={busy} onClick={() => void removePlaylistItem(item)}>Remove</button></div>)}
          </div>
          <div className="media-library-actions"><button type="button" className="button button-outline" disabled={busy} onClick={() => void deletePlaylist(playlist)}>Delete collection</button></div>
        </article>)}
      </section>}
      {activeTab === 'manage' && <section className="panel-card media-library-panel">
        <div className="section-heading-row compact"><div><div className="eyebrow">CONTENT MANAGEMENT</div><h3>Your posts</h3></div><button className="button button-outline" type="button" onClick={() => void loadLibrary()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button></div>
        {posts.length === 0 && <div className="studio-empty">You have not published or scheduled any posts yet.</div>}
        {posts.map((post) => <article className="media-library-row" key={post.id}>
          <div><strong>{post.content_format.replace('_',' ')} · {post.status}</strong><p>{post.body || 'Media post'}</p><small>{post.status === 'scheduled' && post.scheduled_at ? 'Scheduled for ' + new Date(post.scheduled_at).toLocaleString() : new Date(post.created_at).toLocaleString()} · {post.visibility}</small></div>
          <div className="media-library-actions"><button type="button" className="button button-outline" disabled={busy} onClick={() => void changeVisibility(post)}>Change audience</button><button type="button" className="button button-outline" disabled={busy} onClick={() => void deletePost(post)}>Delete</button></div>
        </article>)}
      </section>}
    </section>
  )
}
