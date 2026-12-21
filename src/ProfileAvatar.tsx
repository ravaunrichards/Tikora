import { useEffect, useState } from 'react'
import { useCanonicalProfileAvatar } from './lib/profile-avatar'

type ProfileAvatarProps = {
  name: string
  userId?: string | null
  url?: string | null
  className?: string
  fallbackClassName?: string
  loading?: 'eager' | 'lazy'
}

/** Shared identity image: always resolves the account's own uploaded photo first. */
export function ProfileAvatar({ name, userId, url, className, fallbackClassName, loading = 'lazy' }: ProfileAvatarProps) {
  const { src, refresh } = useCanonicalProfileAvatar(userId, url)
  const [failed, setFailed] = useState(false)
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() || 'TK'
  useEffect(() => { setFailed(false) }, [src])
  if (!src || failed) return <span className={fallbackClassName || className} aria-label={name + ' profile picture'}>{initials}</span>
  return <img className={className} src={src} alt={name + ' profile picture'} loading={loading} decoding="async" onError={() => { if (userId) void refresh(); setFailed(true) }} />
}
