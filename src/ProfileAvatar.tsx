import { useState } from 'react'
import { defaultAvatarReference } from './data'

type ProfileAvatarProps = {
  name: string
  url?: string | null
  className?: string
  fallbackClassName?: string
  loading?: 'eager' | 'lazy'
}

/** Resilient identity image shared by feeds, rankings, stories and profile lists. */
export function ProfileAvatar({ name, url, className, fallbackClassName, loading = 'lazy' }: ProfileAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [defaultFailed, setDefaultFailed] = useState(false)
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() || 'TK'
  const source = url && failedUrl !== url ? url : defaultAvatarReference
  if ((!url || failedUrl === url) && defaultFailed) {
    return <span className={fallbackClassName || className} aria-label={name + ' profile picture'}>{initials}</span>
  }
  return <img className={className} src={source} alt={name + ' profile picture'} loading={loading} decoding="async" onError={() => {
    if (source === defaultAvatarReference) setDefaultFailed(true)
    else setFailedUrl(source)
  }} />
}
