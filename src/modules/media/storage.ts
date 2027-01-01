import type { supabase } from '../../lib/supabase'

type TikoraSupabaseClient = NonNullable<typeof supabase>

const mediaExtensionByType: Readonly<Record<string, string>> = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/x-aac': 'aac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
})

export function resolveTikoraMediaExtension(contentType: string): string | undefined {
  return mediaExtensionByType[contentType.split(';')[0].trim().toLowerCase()]
}

export async function uploadTikoraDataUrl(
  client: TikoraSupabaseClient,
  userId: string,
  folder: 'posts' | 'comments' | 'profiles',
  dataUrl: string,
): Promise<string> {
  const response = await fetch(dataUrl)
  if (!response.ok) throw new Error('Could not read the selected media file')
  const blob = await response.blob()
  const mediaType = blob.type.split(';')[0].trim().toLowerCase()
  const extension = resolveTikoraMediaExtension(mediaType)
  if (!extension) throw new Error('This media format is not supported by Tikora storage')
  const path = folder + '/' + userId + '/' + crypto.randomUUID() + '.' + extension
  const { error } = await client.storage.from('tikora-media').upload(path, blob, {
    contentType: mediaType,
    upsert: false,
  })
  if (error) throw error
  return path
}

export async function getTikoraSignedMediaUrl(
  client: TikoraSupabaseClient,
  path: string,
): Promise<string> {
  const { data, error } = await client.storage.from('tikora-media').createSignedUrl(path, 3600)
  if (error) throw error
  return data.signedUrl
}
