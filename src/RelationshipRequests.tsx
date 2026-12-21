import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'

type RequestRow = { id: string; sender_id?: string; recipient_id?: string; follower_id?: string; followed_id?: string; created_at: string }
type RequestProfile = { id: string; display_name: string | null; username: string | null; avatar_url: string | null }

export default function RelationshipRequests({ session, onNotify }: { session: Session | null; onNotify: (message: string) => void }) {
  const [friends, setFriends] = useState<Array<{ request: RequestRow; profile: RequestProfile }>>([])
  const [follows, setFollows] = useState<Array<{ request: RequestRow; profile: RequestProfile }>>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const notifyRef = useRef(onNotify)
  useEffect(() => { notifyRef.current = onNotify }, [onNotify])

  const refresh = useCallback(async () => {
    if (!session || !supabase) { setFriends([]); setFollows([]); setLoading(false); return }
    setLoading(true)
    const db = supabase as any
    const db = supabase as any
    const [friendResult, followResult] = await Promise.all([
      db.from('friend_requests').select('id,sender_id,recipient_id,created_at').eq('recipient_id', session.user.id).eq('status', 'pending').order('created_at', { ascending: false }),
      db.from('follow_requests').select('id,follower_id,followed_id,created_at').eq('followed_id', session.user.id).eq('status', 'pending').order('created_at', { ascending: false }),
    ])
    if (friendResult.error || followResult.error) {
      notifyRef.current('Relationship requests could not be loaded: ' + (friendResult.error?.message ?? followResult.error?.message))
      setLoading(false)
      return
    }
    const friendRows = (friendResult.data ?? []) as RequestRow[]
    const followRows = (followResult.data ?? []) as RequestRow[]
    const ids = [...new Set([...friendRows.map(row => row.sender_id), ...followRows.map(row => row.follower_id)].filter((id): id is string => Boolean(id)))]
    const profiles = ids.length ? await db.from('profiles').select('id,display_name,username,avatar_url').in('id', ids) : { data: [], error: null }
    if (profiles.error) notifyRef.current('Request profiles could not be loaded: ' + profiles.error.message)
    const byId = new Map(((profiles.data ?? []) as RequestProfile[]).map(profile => [profile.id, profile]))
    setFriends(friendRows.flatMap(request => { const profile = byId.get(request.sender_id ?? ''); return profile ? [{ request, profile }] : [] }))
    setFollows(followRows.flatMap(request => { const profile = byId.get(request.follower_id ?? ''); return profile ? [{ request, profile }] : [] }))
    setLoading(false)
  }, [session?.user.id])

  useEffect(() => { void refresh() }, [refresh])

  async function respond(kind: 'friend' | 'follow', id: string, accept: boolean) {
    if (!supabase) return
    setBusyId(id)
    const { error } = await (supabase as any).rpc(kind === 'friend' ? 'respond_tikora_friend_request' : 'respond_tikora_follow_request', {
      p_request_id: id, p_accept: accept,
    })
    setBusyId('')
    if (error) { onNotify('Request could not be updated: ' + error.message); return }
    onNotify(accept ? 'Request accepted.' : 'Request declined.')
    await refresh()
  }

  return <section className="panel-card relationship-requests">
    <div className="section-heading-row"><div><div className="eyebrow">YOUR CONNECTIONS</div><h2>Requests</h2></div><button type="button" className="button button-outline" onClick={() => void refresh()} disabled={loading}>Refresh</button></div>
    {!session && <p>Sign in to manage friend and follow requests.</p>}
    {loading ? <div className="studio-empty">Loading requests…</div> : <>
      <h3>Friend requests · {friends.length}</h3>
      {!friends.length && <p className="studio-muted">No pending friend requests.</p>}
      {friends.map(({ request, profile }) => <div className="relationship-request-row" key={request.id}>
        <div><strong>{profile.display_name || profile.username || 'Tikora member'}</strong><small>@{profile.username || 'member'}</small></div>
        <button className="button button-outline" disabled={busyId === request.id} onClick={() => void respond('friend', request.id, false)}>Decline</button>
        <button className="button button-primary" disabled={busyId === request.id} onClick={() => void respond('friend', request.id, true)}>Accept</button>
      </div>)}
      <h3>Private-account follow requests · {follows.length}</h3>
      {!follows.length && <p className="studio-muted">No pending follow requests.</p>}
      {follows.map(({ request, profile }) => <div className="relationship-request-row" key={request.id}>
        <div><strong>{profile.display_name || profile.username || 'Tikora member'}</strong><small>@{profile.username || 'member'}</small></div>
        <button className="button button-outline" disabled={busyId === request.id} onClick={() => void respond('follow', request.id, false)}>Decline</button>
        <button className="button button-primary" disabled={busyId === request.id} onClick={() => void respond('follow', request.id, true)}>Accept</button>
      </div>)}
    </>}
  </section>
}
