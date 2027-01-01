import { useEffect, useState } from 'react'
import { useCanonicalProfileAvatar } from '../../lib/profile-avatar'

export interface AvatarProps {
  initials: string
  color: string
  size?: 'small' | 'normal' | 'large' | 'xl'
  live?: boolean
  userId?: string | null
}

export default function Avatar({ initials, color, size = 'normal', live = false, userId }: AvatarProps) {
  const avatarUrl = color.startsWith('url(') ? color.slice(4, -1) : ''
  const { src, refresh } = useCanonicalProfileAvatar(userId, avatarUrl || null)
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [src])
  const showInitials = !src || failed
  return <span className={['avatar', 'avatar-' + size, live ? 'avatar-live' : ''].join(' ')} style={showInitials ? { background: color } : undefined} aria-label={initials ? initials + ' profile picture' : 'Profile picture'}>
    {showInitials ? initials : <img src={src} alt="" loading="lazy" decoding="async" onError={() => { if (userId) void refresh(); setFailed(true) }} />}
  </span>
}
