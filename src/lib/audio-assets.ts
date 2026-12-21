import { supabase } from './supabase'

export const TIKORA_AUDIO_CATEGORIES = [
  'ringtones', 'video_call_ringtones', 'notifications', 'messages', 'voice_reactions',
  'laughter_applause', 'animals_wildlife', 'vehicles_engines', 'instruments',
  'environment_weather', 'footsteps_movement', 'household', 'virtual_gifts',
  'celebrations', 'cultural_traditional', 'jamaican_caribbean', 'interface_feedback',
] as const

export type TikoraAudioCategory = typeof TIKORA_AUDIO_CATEGORIES[number]
export type AudioAsset = {
  id: string
  title: string
  description: string
  original_filename: string
  source_name: string
  source_page_url: string
  download_page_url: string
  storage_path: string
  mime_type: string
  file_size_bytes: number
  duration_ms: number
  sample_rate_hz: number
  channels: number
  sha256: string
  categories: string[]
  tags: string[]
  licence_name: string
  licence_version: string | null
  licence_url: string
  attribution_text: string | null
  copyright_owner: string | null
  commercial_use_allowed: boolean
  redistribution_allowed: boolean
  modification_allowed: boolean
  verification_status: 'pending' | 'approved' | 'verified' | 'rejected'
  is_active: boolean
  asset_version: number
}

const client = () => {
  if (!supabase) throw new Error('Tikora audio requires a configured Supabase client.')
  return supabase
}

export type AudioPreference = { category: TikoraAudioCategory; asset_id: string | null; enabled: boolean; updated_at: string }

export async function audioCatalogRequest<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().functions.invoke('audio-catalog-api', { body })
  if (error) throw new Error(error.message || 'Audio service request failed.')
  if (!data) throw new Error('The audio service returned an empty response.')
  const result = data as T & { error?: string }
  if (result.error) throw new Error(result.error)
  return result
}

export async function listVerifiedAudioAssets(category?: TikoraAudioCategory, search = '') {
  const result = await audioCatalogRequest<{ assets: AudioAsset[]; total: number }>({
    action: 'search', category: category ?? '', query: search.trim(), limit: 50, offset: 0,
  })
  return result.assets ?? []
}

async function requestAudioAssetUrl(assetId: string, action: 'preview' | 'download', expiresIn = 300): Promise<string> {
  const { data, error } = await client().functions.invoke('audio-asset-access', {
    body: { assetId, action, expiresIn },
  })
  if (error) throw new Error(error.message || 'Audio access request failed.')
  const url = (data as { url?: string } | null)?.url
  if (!url) throw new Error('Audio access service did not return a signed URL.')
  return url
}

export async function createAudioPreviewUrl(assetId: string, expiresIn = 300) {
  if (!assetId) throw new Error('A valid audio asset ID is required.')
  return requestAudioAssetUrl(assetId, 'preview', expiresIn)
}

export async function saveAudioPreference(userId: string, category: TikoraAudioCategory, assetId: string | null, enabled = true) {
  if (!userId) throw new Error('Sign in before saving audio preferences.')
  await audioCatalogRequest<{ preference: AudioPreference }>({
    action: 'preferences_set', category, assetId, enabled,
  })
  preferenceCache = null
}

export async function loadAudioPreferences(userId: string) {
  if (!userId) return []
  const result = await audioCatalogRequest<{ preferences: AudioPreference[] }>({ action: 'preferences_get' })
  preferenceCache = { userId, preferences: result.preferences ?? [], expiresAt: Date.now() + 20_000 }
  return result.preferences ?? []
}

export function validateAudioFileMetadata(file: File) {
  const allowed = new Set(['audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/flac','audio/mp4','audio/x-m4a','audio/aac'])
  if (!allowed.has(file.type)) throw new Error('Unsupported audio MIME type.')
  if (file.size <= 0 || file.size > 25 * 1024 * 1024) throw new Error('Audio file must be between 1 byte and 25 MB.')
  return { mimeType: file.type, sizeBytes: file.size, originalFilename: file.name }
}

const AUDIO_MIME_TYPES: Record<string, string[]> = {
  'audio/mpeg': ['.mp3'], 'audio/mp3': ['.mp3'],
  'audio/ogg': ['.ogg', '.oga'], 'application/ogg': ['.ogg', '.oga'],
  'audio/wav': ['.wav'], 'audio/x-wav': ['.wav'],
  'audio/flac': ['.flac'], 'audio/x-flac': ['.flac'],
  'audio/mp4': ['.m4a', '.mp4'], 'audio/x-m4a': ['.m4a'],
  'audio/aac': ['.aac'],
}

export function isAudioFormatSupported(mimeType: string, audio?: HTMLAudioElement): boolean {
  if (!audio || typeof audio.canPlayType !== 'function') return false
  const normalized = mimeType.toLowerCase().split(';')[0].trim()
  const candidates = AUDIO_MIME_TYPES[normalized]
  if (!candidates) return false
  const type = normalized === 'audio/x-m4a' ? 'audio/mp4' : normalized
  return candidates.length > 0 && audio.canPlayType(type) !== ''
}

type CachedPreferences = { userId: string; preferences: AudioPreference[]; expiresAt: number }
let preferenceCache: CachedPreferences | null = null
let activeAudioPlayer: HTMLAudioElement | null = null
let playbackSequence = 0
let activeCategory: TikoraAudioCategory | null = null

function getAudioPlayer(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null
  if (!activeAudioPlayer) {
    activeAudioPlayer = new Audio()
    activeAudioPlayer.preload = 'auto'
    activeAudioPlayer.autoplay = false
    activeAudioPlayer.volume = 1
    activeAudioPlayer.addEventListener('ended', () => {
      activeCategory = null
      activeAudioPlayer?.removeAttribute('src')
      activeAudioPlayer?.load()
    })
    activeAudioPlayer.addEventListener('error', () => { activeCategory = null })
  }
  return activeAudioPlayer
}

/**
 * Plays the user's approved sound for an event. One shared media element is
 * deliberately used so a new event replaces, rather than overlaps, old audio.
 * Call from a user gesture where possible; browser autoplay policy may reject
 * background or gesture-free playback.
 */
export async function playPreferredAudio(category: TikoraAudioCategory): Promise<boolean> {
  const sequence = ++playbackSequence
  try {
    const db = client()
    const { data: authData, error: authError } = await db.auth.getUser()
    if (errorOrNoUser(authError, authData?.user)) return false
    const userId = authData.user.id

    let preferences: AudioPreference[]
    if (preferenceCache?.userId === userId && preferenceCache.expiresAt > Date.now()) {
      preferences = preferenceCache.preferences
    } else {
      const result = await audioCatalogRequest<{ preferences: AudioPreference[] }>({ action: 'preferences_get' })
      preferences = result.preferences ?? []
      preferenceCache = { userId, preferences, expiresAt: Date.now() + 20_000 }
    }
    if (sequence !== playbackSequence) return false

    const preference = preferences.find(item => item.category === category)
    if (!preference?.enabled || !preference.asset_id) return false

    const details = await audioCatalogRequest<{
      available: boolean
      asset?: { id: string; categories: string[]; mime_type?: string }
    }>({ action: 'metadata', assetId: preference.asset_id })
    if (sequence !== playbackSequence || !details.available || !details.asset?.categories?.includes(category)) return false

    const player = getAudioPlayer()
    if (!player || (details.asset.mime_type && !isAudioFormatSupported(details.asset.mime_type, player))) return false

    const signedUrl = await requestAudioAssetUrl(details.asset.id, 'preview', 120)
    if (sequence !== playbackSequence) return false

    // Reuse one element and explicitly reset it before replacing its source.
    player.pause()
    try { player.currentTime = 0 } catch { /* metadata may not have loaded yet */ }
    player.src = signedUrl
    player.load()
    activeCategory = category
    await player.play()
    // A newer request owns the shared element now; never pause its playback.
    if (sequence !== playbackSequence) return false
    return true
  } catch {
    // Optional cues never block a message, notification, gift, or call action.
    return false
  }
}

function errorOrNoUser(error: unknown, user: unknown): boolean {
  return Boolean(error || !user)
}

/** Stop the current cue immediately (e.g. when a call is answered or dismissed). */
export function stopPreferredAudio() {
  playbackSequence += 1
  activeCategory = null
  if (!activeAudioPlayer) return
  activeAudioPlayer.pause()
  try { activeAudioPlayer.currentTime = 0 } catch { /* safe before metadata */ }
  activeAudioPlayer.removeAttribute('src')
  activeAudioPlayer.load()
}

/** The category currently occupying the shared player, useful to event owners. */
export function getActivePreferredAudioCategory(): TikoraAudioCategory | null {
  return activeCategory
}
