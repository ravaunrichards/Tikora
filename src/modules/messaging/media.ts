export function getMessageMediaType(mediaType: string | null | undefined, path: string | null | undefined): string | undefined {
  if (mediaType) return mediaType
  const extension = path?.split('.').pop()?.toLowerCase()
  if (!extension) return undefined
  if (['jpg', 'jpeg'].includes(extension)) return 'image/jpeg'
  if (extension === 'png') return 'image/png'
  if (extension === 'webp') return 'image/webp'
  if (extension === 'gif') return 'image/gif'
  if (extension === 'mp4') return 'video/mp4'
  if (extension === 'webm') return 'video/webm'
  if (['mp3', 'mpeg'].includes(extension)) return 'audio/mpeg'
  if (['m4a', 'aac'].includes(extension)) return 'audio/mp4'
  if (extension === 'wav') return 'audio/wav'
  if (extension === 'ogg') return 'audio/ogg'
  return 'application/octet-stream'
}
