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

export async function listVerifiedAudioAssets(category?: TikoraAudioCategory, search = '') {
  let query = client().from('audio_assets' as never).select('*').eq('is_active', true).eq('verification_status', 'verified')
  if (category) query = query.contains('categories', [category])
  if (search.trim()) query = query.ilike('title', `%${search.trim().replace(/[%_]/g, '')}%`)
  const { data, error } = await query.order('title', { ascending: true })
  if (error) throw error
  return (data ?? []) as unknown as AudioAsset[]
}

export async function createAudioPreviewUrl(asset: AudioAsset, expiresIn = 300) {
  if (!asset.is_active || asset.verification_status !== 'verified') {
    throw new Error('Only verified, active audio assets can be previewed.')
  }
  const { data, error } = await client().storage.from('tikora-audio').createSignedUrl(asset.storage_path, expiresIn)
  if (error) throw error
  return data.signedUrl
}

export async function saveAudioPreference(userId: string, category: TikoraAudioCategory, assetId: string | null, enabled = true) {
  if (!userId) throw new Error('Sign in before saving audio preferences.')
  if (assetId) {
    const { data, error } = await client().from('audio_assets' as never).select('id')
      .eq('id', assetId).eq('is_active', true).eq('verification_status', 'verified').maybeSingle()
    if (error) throw error
    if (!data) throw new Error('That sound is not in the verified audio catalogue.')
  }
  const preferencesTable = (client().from as unknown as (table: string) => {
    upsert: (
      values: Record<string, unknown>,
      options: { onConflict: string },
    ) => PromiseLike<{ error: { message: string } | null }>
  })('audio_asset_preferences')
  const { error } = await preferencesTable.upsert(
    { user_id: userId, category, asset_id: assetId, enabled, updated_at: new Date().toISOString() },
    { onConflict: 'user_id,category' },
  )
  if (error) throw new Error(error.message)
}

export async function loadAudioPreferences(userId: string) {
  if (!userId) return []
  const { data, error } = await client().from('audio_asset_preferences' as never)
    .select('category,asset_id,enabled,updated_at').eq('user_id', userId)
  if (error) throw error
  return (data ?? []) as unknown as Array<{category:TikoraAudioCategory;asset_id:string|null;enabled:boolean;updated_at:string}>
}

export function validateAudioFileMetadata(file: File) {
  const allowed = new Set(['audio/mpeg','audio/mp3','audio/ogg','audio/wav','audio/x-wav','audio/flac','audio/mp4','audio/x-m4a','audio/aac'])
  if (!allowed.has(file.type)) throw new Error('Unsupported audio MIME type.')
  if (file.size <= 0 || file.size > 25 * 1024 * 1024) throw new Error('Audio file must be between 1 byte and 25 MB.')
  return { mimeType: file.type, sizeBytes: file.size, originalFilename: file.name }
}
