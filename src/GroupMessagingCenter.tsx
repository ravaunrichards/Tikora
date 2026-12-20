import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'

type Group = { id: string; title: string; updated_at: string }
type Candidate = { id: string; username: string; display_name: string }
type GroupMessage = { id: string; sender_id: string; body: string; media_path: string | null; created_at: string; sender_name: string; media_url?: string }

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i

export default function GroupMessagingCenter({ session, onNotify }: { session: Session | null; onNotify: (message: string) => void }) {
  const client = supabase as unknown as SupabaseClient | null
  const onNotifyRef = useRef(onNotify)
  onNotifyRef.current = onNotify
  const [groups, setGroups] = useState<Group[]>([])
  const [activeId, setActiveId] = useState('')
  const [messages, setMessages] = useState<GroupMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [draft, setDraft] = useState('')
  const [groupTitle, setGroupTitle] = useState('')
  const [search, setSearch] = useState('')
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [selectedMembers, setSelectedMembers] = useState<Candidate[]>([])
  const [creating, setCreating] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordingBusy, setRecordingBusy] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const loadGroups = useCallback(async () => {
    if (!client || !session) { setGroups([]); setActiveId(''); return }
    const memberships = await client.from('dm_group_conversation_members')
      .select('conversation_id').eq('user_id', session.user.id).is('left_at', null)
    if (memberships.error) { onNotifyRef.current('Group conversations could not be loaded: ' + memberships.error.message); return }
    const ids = [...new Set((memberships.data ?? []).map((row) => row.conversation_id))]
    if (!ids.length) { setGroups([]); setActiveId(''); return }
    const result = await client.from('dm_group_conversations')
      .select('id,title,updated_at').in('id', ids).order('updated_at', { ascending: false })
    if (result.error) { onNotifyRef.current('Group conversations could not be loaded: ' + result.error.message); return }
    const next = (result.data ?? []) as Group[]
    setGroups(next)
    setActiveId((current) => next.some((group) => group.id === current) ? current : next[0]?.id ?? '')
  }, [client, session?.user.id])

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!client || !session || !uuidPattern.test(conversationId)) { setMessages([]); return }
    setLoading(true)
    const result = await client.from('dm_group_messages')
      .select('id,sender_id,body,media_path,created_at')
      .eq('conversation_id', conversationId).order('created_at', { ascending: true }).limit(200)
    if (result.error) { setLoading(false); onNotifyRef.current('Group messages could not be loaded: ' + result.error.message); return }
    const rows = result.data ?? []
    const senderIds = [...new Set(rows.map((row) => row.sender_id))]
    const profiles = senderIds.length
      ? await client.from('profiles').select('id,username,display_name').in('id', senderIds)
      : { data: [], error: null }
    const names = new Map((profiles.data ?? []).map((profile) => [profile.id, profile.display_name || profile.username]))
    const mapped = await Promise.all(rows.map(async (row) => {
      let mediaUrl: string | undefined
      if (row.media_path) {
        const signed = await client.storage.from('tikora-media').createSignedUrl(row.media_path, 3600)
        if (!signed.error) mediaUrl = signed.data.signedUrl
      }
      return { ...row, sender_name: names.get(row.sender_id) ?? 'Tikora member', ...(mediaUrl ? { media_url: mediaUrl } : {}) }
    }))
    setMessages(mapped)
    setLoading(false)
  }, [client, session?.user.id])

  useEffect(() => { void loadGroups() }, [loadGroups])

  useEffect(() => {
    if (!client || !session || !activeId) { setMessages([]); return }
    void loadMessages(activeId)
    const channel = client.channel('tikora-group-messages-' + activeId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dm_group_messages', filter: 'conversation_id=eq.' + activeId }, () => {
        void loadMessages(activeId)
        void loadGroups()
      }).subscribe()
    return () => { void client.removeChannel(channel) }
  }, [client, session?.user.id, activeId, loadMessages, loadGroups])

  useEffect(() => () => {
    recorderRef.current?.stream.getTracks().forEach((track) => track.stop())
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  async function searchMembers(value: string) {
    setSearch(value)
    if (!client || !session || value.trim().length < 2) { setCandidates([]); return }
    const result = await client.from('profiles').select('id,username,display_name')
      .ilike('username', '%' + value.trim().replace(/[%_]/g, '') + '%')
      .neq('id', session.user.id).limit(8)
    if (result.error) { onNotifyRef.current('Account search failed: ' + result.error.message); return }
    setCandidates((result.data ?? []) as Candidate[])
  }

  async function createGroup() {
    if (!client || !session || creating) return
    if (selectedMembers.length < 1) { onNotifyRef.current('Choose at least one other account for your group.'); return }
    setCreating(true)
    const result = await client.rpc('create_tikora_group_conversation', {
      p_title: groupTitle.trim(),
      p_member_ids: [session.user.id, ...selectedMembers.map((member) => member.id)],
    })
    setCreating(false)
    if (result.error || !result.data) { onNotifyRef.current('Group could not be created: ' + (result.error?.message ?? 'No conversation ID returned.')); return }
    setGroupTitle('')
    setSearch('')
    setCandidates([])
    setSelectedMembers([])
    await loadGroups()
    setActiveId(result.data)
    onNotifyRef.current('Group conversation created.')
  }

  async function sendText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!client || !session || !activeId || !body || body.length > 10000) return
    const result = await client.from('dm_group_messages').insert({
      conversation_id: activeId, sender_id: session.user.id, body,
    }).select('id').single()
    if (result.error) { onNotifyRef.current('Message could not be sent: ' + result.error.message); return }
    setDraft('')
    await loadMessages(activeId)
    await loadGroups()
  }

  async function startVoiceMessage() {
    if (!client || !session || !activeId || recordingBusy) return
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotifyRef.current('Voice recording is not supported by this browser or device.')
      return
    }
    const conversationId = activeId
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      const chunks: BlobPart[] = []
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = async () => {
        setRecording(false)
        setRecordingBusy(true)
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
          if (!blob.size || blob.size > 15 * 1024 * 1024) throw new Error('Voice message must be between 1 byte and 15 MB.')
          const extension = blob.type.includes('ogg') ? 'ogg' : blob.type.includes('mp4') ? 'm4a' : 'webm'
          const path = 'group-messages/' + conversationId + '/' + session.user.id + '/' + crypto.randomUUID() + '.' + extension
          const uploaded = await client.storage.from('tikora-media').upload(path, blob, { contentType: blob.type, upsert: false })
          if (uploaded.error) throw uploaded.error
          const inserted = await client.from('dm_group_messages').insert({
            conversation_id: conversationId, sender_id: session.user.id, body: '', media_path: path,
          })
          if (inserted.error) {
            await client.storage.from('tikora-media').remove([path])
            throw inserted.error
          }
          await loadMessages(conversationId)
          await loadGroups()
        } catch (error) {
          onNotifyRef.current('Voice message failed: ' + (error instanceof Error ? error.message : 'Please try again.'))
        } finally {
          stream.getTracks().forEach((track) => track.stop())
          streamRef.current = null
          recorderRef.current = null
          setRecordingBusy(false)
        }
      }
      recorder.start()
      setRecording(true)
    } catch (error) {
      onNotifyRef.current('Microphone access failed: ' + (error instanceof Error ? error.message : 'Check microphone permission.'))
    }
  }

  function stopVoiceMessage() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  if (!session || !client) return null
  const activeGroup = groups.find((group) => group.id === activeId)

  return (
    <section className="panel-card" aria-label="Group messaging" style={{ marginTop: 18, padding: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div><div className="eyebrow">COMMUNITY CONVERSATIONS</div><h2 style={{ margin: '4px 0' }}>Group messages</h2><p style={{ margin: 0, opacity: .75 }}>Private, persistent conversations with your selected Tikora members.</p></div>
        <span className="online-indicator">● Supabase connected</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 14, marginTop: 16 }}>
        <aside style={{ display: 'grid', alignContent: 'start', gap: 8 }}>
          <strong>Your groups</strong>
          {groups.map((group) => <button key={group.id} type="button" className={activeId === group.id ? 'button button-primary' : 'button button-soft'} onClick={() => setActiveId(group.id)}>{group.title}</button>)}
          {!groups.length && <small>No group conversations yet.</small>}
          <div style={{ borderTop: '1px solid var(--border-subtle, #ddd)', paddingTop: 12, marginTop: 8 }}>
            <strong>Create a group</strong>
            <input aria-label="Group name" maxLength={80} value={groupTitle} onChange={(event) => setGroupTitle(event.target.value)} placeholder="Group name" style={{ width: '100%', marginTop: 8 }} />
            <input aria-label="Find members by username" value={search} onChange={(event) => void searchMembers(event.target.value)} placeholder="Find members by username" style={{ width: '100%', marginTop: 8 }} />
            {candidates.map((candidate) => <button key={candidate.id} type="button" className="button button-soft" style={{ display: 'block', width: '100%', marginTop: 5 }} onClick={() => setSelectedMembers((current) => current.some((member) => member.id === candidate.id) ? current : [...current, candidate])}>+ {candidate.display_name} (@{candidate.username})</button>)}
            {selectedMembers.map((member) => <button key={member.id} type="button" className="button button-soft" onClick={() => setSelectedMembers((current) => current.filter((item) => item.id !== member.id))}>Remove {member.username} ×</button>)}
            <button type="button" className="button button-primary" disabled={creating || !groupTitle.trim() || selectedMembers.length === 0} onClick={() => void createGroup()} style={{ width: '100%', marginTop: 8 }}>{creating ? 'Creating…' : 'Create group'}</button>
          </div>
        </aside>
        <div style={{ minWidth: 0 }}>
          <strong>{activeGroup?.title ?? 'Select a group'}</strong>
          <div aria-live="polite" style={{ minHeight: 170, maxHeight: 360, overflowY: 'auto', border: '1px solid var(--border-subtle, #ddd)', borderRadius: 12, padding: 12, marginTop: 8, display: 'grid', alignContent: 'start', gap: 10 }}>
            {loading && <small>Loading messages…</small>}
            {!loading && !messages.length && <small>{activeGroup ? 'No messages yet. Start the conversation.' : 'Create a group or select an existing conversation.'}</small>}
            {messages.map((message) => <div key={message.id} style={{ justifySelf: message.sender_id === session.user.id ? 'end' : 'start', maxWidth: '88%', background: 'var(--surface-secondary, #f1f2f5)', borderRadius: 12, padding: 10 }}>
              <small style={{ display: 'block', fontWeight: 700 }}>{message.sender_name}</small>
              {message.body && <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.body}</div>}
              {message.media_url && <audio controls preload="none" src={message.media_url} style={{ maxWidth: '100%' }}>Audio message</audio>}
              <small style={{ display: 'block', opacity: .65, marginTop: 4 }}>{new Date(message.created_at).toLocaleString()}</small>
            </div>)}
          </div>
          <form onSubmit={sendText} style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={10000} placeholder={activeGroup ? 'Write a group message…' : 'Select a group first'} disabled={!activeGroup} style={{ flex: 1, minWidth: 0 }} />
            <button type="submit" className="button button-primary" disabled={!activeGroup || !draft.trim()}>Send</button>
            <button type="button" className="button button-soft" disabled={!activeGroup || recordingBusy} onClick={() => recording ? stopVoiceMessage() : void startVoiceMessage()}>{recording ? 'Stop' : recordingBusy ? 'Saving…' : 'Voice'}</button>
          </form>
          {recording && <small role="status">Recording voice message. Select Stop to send it.</small>}
        </div>
      </div>
    </section>
  )
}
