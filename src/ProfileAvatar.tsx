import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type ProfileAvatarProps = {
  name: string
  userId?: string | null
  url?: string | null
  className?: string
  fallbackClassName?: string
  loading?: 'eager' | 'lazy'
}

/** Resolve the canonical uploaded photo from the user's profile record. */
export function ProfileAvatar({ name, userId, url, className, fallbackClassName, loading = 'lazy' }: ProfileAvatarProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(userId ? null : (url || null))
  const [failed, setFailed] = useState(false)
  const initials = name.trim().split(/\\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() || 'TK'
  useEffect(() => {
    let active = true
    setFailed(false)
    if (!userId || !supabase) { setResolvedUrl(url || null); return () => { active = false } }
    setResolvedUrl(null)
    void (async () => {
      const { data: profile, error } = await supabase!.from('profiles').select('avatar_path, avatar_url').eq('id', userId).maybeSingle()
      if (!active) return
      if (error || !profile) { setResolvedUrl(url || null); return }
      if (profile.avatar_path) {
        const { data: signed, error: signError } = await supabase!.storage.from('tikora-media').createSignedUrl(profile.avatar_path, 3600)
        if (!active) return
        setResolvedUrl(!signError && signed?.signedUrl ? signed.signedUrl : profile.avatar_url || url || null)
      } else setResolvedUrl(profile.avatar_url || url || null)
    })()
    return () => { active = false }
  }, [userId, url])
  if (!resolvedUrl || failed) return <span className={fallbackClassName || className} aria-label={name + ' profile picture'}>{initials}</span>
  return <img className={className} src={resolvedUrl} alt={name + ' profile picture'} loading={loading} decoding="async" onError={() => setFailed(true)} />
}
