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

export async function createAudioPreviewUrl(asset: AudioAsset, expiresIn = 300) {
  if (!asset.id) throw new Error('A valid audio asset ID is required.')
  return requestAudioAssetUrl(asset.id, 'preview', expiresIn)
}

export async function saveAudioPreference(userId: string, category: TikoraAudioCategory, assetId: string | null, enabled = true) {
  if (!userId) throw new Error('Sign in before saving audio preferences.')
  await audioCatalogRequest<{ preference: AudioPreference }>({
    action: 'preferences_set', category, assetId, enabled,
  })
}

export async function loadAudioPreferences(userId: string) {
  if (!userId) return []
  const result = await audioCatalogRequest<{ preferences: AudioPreference[] }>({ action: 'preferences_get' })
  return result.preferences ?? []
}

export function validateAudioFileMetadata(file: File) {
  const allowed = new Set(['audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/flac','audio/mp4','audio/x-m4a','audio/aac'])
  if (!allowed.has(file.type)) throw new Error('Unsupported audio MIME type.')
  if (file.size <= 0 || file.size > 25 * 1024 * 1024) throw new Error('Audio file must be between 1 byte and 25 MB.')
  return { mimeType: file.type, sizeBytes: file.size, originalFilename: file.name }
}

let activeAudioPlayer: HTMLAudioElement | null = null

export async function playPreferredAudio(category: TikoraAudioCategory): Promise<boolean> {
  try {
    const db = client()
    const { data: authData, error: authError } = await db.auth.getUser()
    if (authError || !authData.user) return false

    const { preferences } = await audioCatalogRequest<{ preferences: AudioPreference[] }>({ action: 'preferences_get' })
    const preference = preferences.find(item => item.category === category)
    if (!preference?.enabled || !preference.asset_id) return false

    const details = await audioCatalogRequest<{
      available: boolean
      asset?: { id: string; categories: string[] }
    }>({ action: 'metadata', assetId: preference.asset_id })
    if (!details.available || !details.asset?.categories?.includes(category)) return false

    const signedUrl = await requestAudioAssetUrl(details.asset.id, 'preview', 120)
    activeAudioPlayer?.pause()
    const player = new Audio(signedUrl)
    activeAudioPlayer = player
    player.onended = () => { if (activeAudioPlayer === player) activeAudioPlayer = null }
    player.onerror = () => { if (activeAudioPlayer === player) activeAudioPlayer = null }
    await player.play()
    return true
  } catch {
    // Optional audio must never interrupt notifications, messages, calls or gifting.
    return false
  }
}

export function stopPreferredAudio() {
  activeAudioPlayer?.pause()
  activeAudioPlayer = null
}
