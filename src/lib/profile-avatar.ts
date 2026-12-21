import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

type CachedAvatar = { url: string | null; expiresAt: number }
const CACHE_TTL_MS = 5 * 60 * 1000
const avatarCache = new Map<string, CachedAvatar>()
const avatarRequests = new Map<string, Promise<string | null>>()

export function invalidateCanonicalProfileAvatar(userId: string) {
  avatarCache.delete(userId)
  avatarRequests.delete(userId)
}

async function loadCanonicalAvatar(userId: string, fallbackUrl?: string | null, forceRefresh = false): Promise<string | null> {
  const cached = avatarCache.get(userId)
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) return cached.url || fallbackUrl || null
  if (!forceRefresh) {
    const pending = avatarRequests.get(userId)
    if (pending) return pending
  }
  const request = (async () => {
    if (!supabase) return fallbackUrl || null
    const { data: profile, error } = await supabase.from('profiles').select('avatar_path, avatar_url').eq('id', userId).maybeSingle()
    if (error || !profile) return fallbackUrl || null
    let url: string | null = profile.avatar_url || fallbackUrl || null
    if (profile.avatar_path) {
      const { data, error: signError } = await supabase.storage.from('tikora-media').createSignedUrl(profile.avatar_path, 3600)
      if (!signError && data?.signedUrl) url = data.signedUrl
    }
    avatarCache.set(userId, { url, expiresAt: Date.now() + CACHE_TTL_MS })
    return url
  })()
  avatarRequests.set(userId, request)
  try { return await request } finally { if (avatarRequests.get(userId) === request) avatarRequests.delete(userId) }
}

export function useCanonicalProfileAvatar(userId?: string | null, fallbackUrl?: string | null) {
  const [src, setSrc] = useState<string | null>(userId ? null : fallbackUrl || null)
  const [loading, setLoading] = useState(Boolean(userId))
  const refresh = useCallback(async () => {
    if (!userId) { setSrc(fallbackUrl || null); setLoading(false); return }
    setLoading(true)
    const next = await loadCanonicalAvatar(userId, fallbackUrl, true)
    setSrc(next)
    setLoading(false)
  }, [userId, fallbackUrl])
  useEffect(() => {
    let active = true
    if (!userId) { setSrc(fallbackUrl || null); setLoading(false); return () => { active = false } }
    setLoading(true)
    void loadCanonicalAvatar(userId, fallbackUrl).then((next) => {
      if (active) { setSrc(next); setLoading(false) }
    })
    return () => { active = false }
  }, [userId, fallbackUrl])
  return { src, loading, refresh }
}
