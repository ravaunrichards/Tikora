import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './settings-services-center.css'

type Tab = 'family' | 'cloud' | 'devices'
type FamilyGroup = { id: string; name: string; owner_user_id: string; status: string }
type FamilyMember = { id: string; group_id: string; user_id: string; role: string; supervision_enabled: boolean; daily_screen_time_limit_minutes: number | null }
type FamilyInvitation = { id: string; group_id: string; invitee_user_id: string; role: string; status: string; expires_at: string; invited_by: string }
type CloudFile = { id: string; storage_path: string; original_name: string; content_type: string; size_bytes: number; checksum_sha256: string; created_at: string }
type Device = { id: string; device_key_hash: string; device_name: string; platform: string; device_type: string; last_active_at: string; location_sharing_enabled: boolean; location_updated_at: string | null; revoked_at: string | null }

const db = supabase as any
const DEVICE_KEY = 'tikora:device-key:v1'
const MAX_FILE_BYTES = 100 * 1024 * 1024 - 64
const MAGIC = new Uint8Array([84, 75, 67, 76, 79, 85, 68, 1])

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return copy.buffer
}

async function digestHex(value: ArrayBuffer | Uint8Array): Promise<string> {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value)
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(bytes))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function getDeviceKey(): string {
  let key = ''
  try { key = localStorage.getItem(DEVICE_KEY) ?? '' } catch { /* storage may be disabled */ }
  if (!key) {
    key = crypto.randomUUID()
    try { localStorage.setItem(DEVICE_KEY, key) } catch { /* generated for this session only */ }
  }
  return key
}

function platform(): Device['platform'] {
  const ua = navigator.userAgent.toLowerCase()
  if (/android/.test(ua)) return 'android'
  if (/iphone|ipad|ipod/.test(ua)) return 'ios'
  return 'web'
}

async function deriveBackupKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: toArrayBuffer(salt), iterations: 310000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function encryptFile(file: File, passphrase: string): Promise<{ blob: Blob; checksum: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveBackupKey(passphrase, salt)
  const plaintext = await file.arrayBuffer()
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, plaintext)
  const output = new Uint8Array(MAGIC.length + salt.length + iv.length + ciphertext.byteLength)
  output.set(MAGIC, 0)
  output.set(salt, MAGIC.length)
  output.set(iv, MAGIC.length + salt.length)
  output.set(new Uint8Array(ciphertext), MAGIC.length + salt.length + iv.length)
  return { blob: new Blob([toArrayBuffer(output)], { type: 'application/octet-stream' }), checksum: await digestHex(output) }
}

async function decryptFile(blob: Blob, passphrase: string, mimeType: string): Promise<Blob> {
  const data = new Uint8Array(await blob.arrayBuffer())
  const header = data.slice(0, MAGIC.length)
  if (header.some((value, index) => value !== MAGIC[index])) throw new Error('This file is not a supported TIKORA encrypted cloud file.')
  const salt = data.slice(MAGIC.length, MAGIC.length + 16)
  const iv = data.slice(MAGIC.length + 16, MAGIC.length + 28)
  const ciphertext = data.slice(MAGIC.length + 28)
  const key = await deriveBackupKey(passphrase, salt)
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, toArrayBuffer(ciphertext))
  return new Blob([plaintext], { type: mimeType || 'application/octet-stream' })
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  URL.revokeObjectURL(url)
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

export default function SettingsServicesCenter({ session, onNotify }: {
  session: Session | null
  onNotify: (message: string) => void
}) {
  const [tab, setTab] = useState<Tab>('family')
  const [groups, setGroups] = useState<FamilyGroup[]>([])
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [invitations, setInvitations] = useState<FamilyInvitation[]>([])
  const [outgoingInvitations, setOutgoingInvitations] = useState<FamilyInvitation[]>([])
  const [files, setFiles] = useState<CloudFile[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [groupName, setGroupName] = useState('My Family')
  const [inviteUsername, setInviteUsername] = useState('')
  const [inviteRole, setInviteRole] = useState('member')
  const [deviceName, setDeviceName] = useState('')
  const [currentDeviceHash, setCurrentDeviceHash] = useState('')
  const [memberLimits, setMemberLimits] = useState<Record<string, string>>({})
  const [memberSupervision, setMemberSupervision] = useState<Record<string, boolean>>({})
  const [passphrase, setPassphrase] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const userId = session?.user.id ?? ''

  const reload = useCallback(async () => {
    if (!userId || !db) {
      setGroups([]); setMembers([]); setInvitations([]); setOutgoingInvitations([]); setFiles([]); setDevices([])
      return
    }
    setError('')
    const [groupResult, invitationResult, fileResult, deviceResult] = await Promise.all([
      db.from('tikora_family_groups').select('*').eq('status', 'active').order('created_at', { ascending: false }),
      db.from('tikora_family_invitations').select('*').eq('invitee_user_id', userId).eq('status', 'pending').order('created_at', { ascending: false }),
      db.from('tikora_cloud_files').select('*').order('created_at', { ascending: false }),
      db.from('tikora_registered_devices').select('*').order('last_active_at', { ascending: false }),
    ])
    const failed = [groupResult, invitationResult, fileResult, deviceResult].find((result) => result.error)
    if (failed?.error) {
      setError(failed.error.message)
      return
    }
    const nextGroups = (groupResult.data ?? []) as FamilyGroup[]
    setGroups(nextGroups)
    setInvitations((invitationResult.data ?? []) as FamilyInvitation[])
    setFiles((fileResult.data ?? []) as CloudFile[])
    setDevices((deviceResult.data ?? []) as Device[])
    if (nextGroups.length) {
      const [result, outgoing] = await Promise.all([
        db.from('tikora_family_members').select('*').in('group_id', nextGroups.map((group) => group.id)).is('left_at', null),
        db.from('tikora_family_invitations').select('*').in('group_id', nextGroups.map((group) => group.id)).eq('status', 'pending').order('created_at', { ascending: false }),
      ])
      if (result.error || outgoing.error) setError(result.error?.message ?? outgoing.error?.message ?? 'Family data could not be loaded.')
      else {
        setOutgoingInvitations((outgoing.data ?? []) as FamilyInvitation[])
        const nextMembers = (result.data ?? []) as FamilyMember[]
        setMembers(nextMembers)
        setMemberLimits(Object.fromEntries(nextMembers.map((member) => [member.id, String(member.daily_screen_time_limit_minutes ?? '')])))
        setMemberSupervision(Object.fromEntries(nextMembers.map((member) => [member.id, member.supervision_enabled])))
      }
    } else {
      setMembers([])
      setOutgoingInvitations([])
    }
  }, [userId])

  const currentDeviceKey = useMemo(() => getDeviceKey(), [])
  useEffect(() => { void reload() }, [reload])
  useEffect(() => { void digestHex(new TextEncoder().encode(currentDeviceKey)).then(setCurrentDeviceHash) }, [currentDeviceKey])

  const cloudBytes = useMemo(() => files.reduce((total, file) => total + file.size_bytes, 0), [files])

  async function createGroup() {
    if (!userId || !groupName.trim() || busy) return
    setBusy('create-family'); setError('')
    try {
      const created = await db.from('tikora_family_groups').insert({ owner_user_id: userId, name: groupName.trim() }).select('id').single()
      if (created.error) throw created.error
      const owner = await db.from('tikora_family_members').insert({ group_id: created.data.id, user_id: userId, role: 'owner' })
      if (owner.error) throw new Error('The family group was created, but owner membership could not be initialized. Refresh and retry: ' + owner.error.message)
      await reload()
      onNotify('TIKORA Family group created.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Family group could not be created.') }
    finally { setBusy('') }
  }

  async function removeFamilyMember(member: FamilyMember) {
    if (busy || member.role === 'owner') return
    setBusy('remove-member-' + member.id); setError('')
    try {
      const result = await db.from('tikora_family_members').delete().eq('id', member.id).eq('group_id', member.group_id)
      if (result.error) throw result.error
      await reload()
      onNotify(member.user_id === userId ? 'You left the TIKORA Family group.' : 'Family member removed.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Family membership could not be changed.') }
    finally { setBusy('') }
  }

  async function revokeFamilyInvitation(invitation: FamilyInvitation) {
    if (busy) return
    setBusy('revoke-invite-' + invitation.id); setError('')
    try {
      const result = await db.from('tikora_family_invitations').update({ status: 'revoked' }).eq('id', invitation.id)
      if (result.error) throw result.error
      await reload()
      onNotify('Family invitation revoked.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Family invitation could not be revoked.') }
    finally { setBusy('') }
  }

  async function archiveFamilyGroup(group: FamilyGroup) {
    if (busy) return
    setBusy('archive-family-' + group.id); setError('')
    try {
      const result = await db.from('tikora_family_groups').update({ status: 'archived' }).eq('id', group.id)
      if (result.error) throw result.error
      await reload()
      onNotify('Family group archived.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Family group could not be archived.') }
    finally { setBusy('') }
  }

  async function saveMemberControls(member: FamilyMember) {
    if (!userId || busy) return
    setBusy('member-' + member.id); setError('')
    try {
      const rawLimit = memberLimits[member.id]?.trim() ?? ''
      const limit = rawLimit ? Number(rawLimit) : null
      if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 1440)) throw new Error('Daily screen-time limit must be between 1 and 1,440 minutes.')
      const result = await db.from('tikora_family_members').update({
        supervision_enabled: Boolean(memberSupervision[member.id]),
        daily_screen_time_limit_minutes: limit,
      }).eq('id', member.id).eq('group_id', member.group_id)
      if (result.error) throw result.error
      await reload()
      onNotify('Family supervision preferences saved. Device-wide enforcement depends on the child app and platform permissions.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Family supervision preferences could not be saved.') }
    finally { setBusy('') }
  }

  async function inviteMember(group: FamilyGroup) {
    if (!userId || !inviteUsername.trim() || busy) return
    setBusy('invite-family'); setError('')
    try {
      const username = inviteUsername.trim().replace(/^@/, '')
      const lookup = await db.from('profiles').select('id').eq('username', username).maybeSingle()
      if (lookup.error) throw lookup.error
      if (!lookup.data?.id) throw new Error('No accessible TIKORA account matched that username. Check the username and the recipient account privacy settings.')
      if (lookup.data.id === userId) throw new Error('You cannot invite yourself.')
      const invitation = await db.from('tikora_family_invitations').insert({
        group_id: group.id, invitee_user_id: lookup.data.id, invited_by: userId, role: inviteRole,
      })
      if (invitation.error) throw invitation.error
      setInviteUsername('')
      await reload()
      onNotify('Family invitation sent. The recipient must accept it before joining.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Invitation could not be sent.') }
    finally { setBusy('') }
  }

  async function respondInvitation(invitation: FamilyInvitation, accept: boolean) {
    if (!userId || busy) return
    setBusy('invitation-' + invitation.id); setError('')
    try {
      if (accept) {
        const join = await db.from('tikora_family_members').insert({ group_id: invitation.group_id, user_id: userId, role: invitation.role, invited_by: invitation.invited_by })
        if (join.error) throw join.error
      }
      const update = await db.from('tikora_family_invitations').update({
        status: accept ? 'accepted' : 'declined',
        accepted_at: accept ? new Date().toISOString() : null,
      }).eq('id', invitation.id)
      if (update.error) throw update.error
      await reload()
      onNotify(accept ? 'You joined the TIKORA Family group.' : 'Family invitation declined.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Invitation response failed.') }
    finally { setBusy('') }
  }

  async function registerDevice() {
    if (!userId || busy) return
    setBusy('register-device'); setError('')
    try {
      const keyHash = await digestHex(new TextEncoder().encode(currentDeviceKey))
      const result = await db.from('tikora_registered_devices').upsert({
        user_id: userId, device_key_hash: keyHash, device_name: deviceName.trim() || 'This device',
        platform: platform(), device_type: /tablet|ipad/i.test(navigator.userAgent) ? 'tablet' : /mobile|android|iphone/i.test(navigator.userAgent) ? 'phone' : 'desktop',
        last_active_at: new Date().toISOString(), revoked_at: null,
      }, { onConflict: 'user_id,device_key_hash' })
      if (result.error) throw result.error
      await reload()
      onNotify('This device is now listed in your TIKORA Device Centre.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Device registration failed.') }
    finally { setBusy('') }
  }

  async function updateLocation(device: Device, enable: boolean) {
    if (!userId || busy) return
    setBusy('location-' + device.id); setError('')
    try {
      if (device.device_key_hash !== currentDeviceHash) throw new Error('For privacy, a one-time location can only be captured from the device currently in use.')
      if (!enable) {
        const result = await db.from('tikora_registered_devices').update({
          location_sharing_enabled: false, last_location_lat: null, last_location_lng: null,
          last_location_accuracy_m: null, location_updated_at: null,
        }).eq('id', device.id).eq('user_id', userId)
        if (result.error) throw result.error
      } else {
        if (!navigator.geolocation) throw new Error('Location is not available in this browser or device.')
        const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }))
        const result = await db.from('tikora_registered_devices').update({
          location_sharing_enabled: true, last_location_lat: position.coords.latitude,
          last_location_lng: position.coords.longitude, last_location_accuracy_m: position.coords.accuracy,
          location_updated_at: new Date().toISOString(), last_active_at: new Date().toISOString(),
        }).eq('id', device.id).eq('user_id', userId).is('revoked_at', null)
        if (result.error) throw result.error
      }
      await reload()
      onNotify(enable ? 'One-time location recorded with your consent.' : 'Location sharing stopped and the stored location was cleared.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Location preference could not be updated.') }
    finally { setBusy('') }
  }

  async function removeDevice(device: Device) {
    if (!userId || busy) return
    setBusy('remove-' + device.id); setError('')
    try {
      const result = await db.from('tikora_registered_devices').update({
        revoked_at: new Date().toISOString(), location_sharing_enabled: false,
        last_location_lat: null, last_location_lng: null, last_location_accuracy_m: null, location_updated_at: null,
      }).eq('id', device.id).eq('user_id', userId)
      if (result.error) throw result.error
      await reload()
      onNotify('Device removed from the TIKORA registry. This does not remotely sign out its operating-system or Supabase session.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Device could not be removed.') }
    finally { setBusy('') }
  }

  async function uploadCloudFile() {
    if (!userId || !selectedFile || !passphrase || passphrase.length < 12 || busy) return
    if (selectedFile.size > MAX_FILE_BYTES) { setError('Files must be 100 MB or smaller.'); return }
    setBusy('upload-cloud'); setError('')
    const id = crypto.randomUUID()
    const path = userId + '/' + id + '.tikora.enc'
    try {
      const encrypted = await encryptFile(selectedFile, passphrase)
      const upload = await supabase!.storage.from('tikora-cloud').upload(path, encrypted.blob, { contentType: 'application/octet-stream', upsert: false })
      if (upload.error) throw upload.error
      const metadata = await db.from('tikora_cloud_files').insert({
        id, user_id: userId, storage_path: path, original_name: selectedFile.name,
        content_type: selectedFile.type || 'application/octet-stream', size_bytes: encrypted.blob.size,
        checksum_sha256: encrypted.checksum,
      })
      if (metadata.error) {
        await supabase!.storage.from('tikora-cloud').remove([path])
        throw metadata.error
      }
      setSelectedFile(null); setPassphrase('')
      await reload()
      onNotify('Encrypted file uploaded to TIKORA Cloud. Keep your recovery passphrase safe; TIKORA cannot recover it.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Cloud upload failed.') }
    finally { setBusy('') }
  }

  async function downloadCloudFile(file: CloudFile) {
    if (!passphrase || passphrase.length < 12 || busy) return
    setBusy('download-' + file.id); setError('')
    try {
      const result = await supabase!.storage.from('tikora-cloud').download(file.storage_path)
      if (result.error) throw result.error
      const checksum = await digestHex(await result.data.arrayBuffer())
      if (checksum !== file.checksum_sha256) throw new Error('Cloud file integrity check failed. The encrypted object does not match its saved SHA-256 checksum.')
      const plain = await decryptFile(result.data, passphrase, file.content_type)
      downloadBlob(plain, file.original_name)
      setPassphrase('')
      onNotify('Cloud file decrypted locally and downloaded.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The file could not be decrypted. Check your passphrase.') }
    finally { setBusy('') }
  }

  async function deleteCloudFile(file: CloudFile) {
    if (busy) return
    setBusy('delete-' + file.id); setError('')
    try {
      const removed = await supabase!.storage.from('tikora-cloud').remove([file.storage_path])
      if (removed.error) throw removed.error
      const metadata = await db.from('tikora_cloud_files').delete().eq('id', file.id).eq('user_id', userId)
      if (metadata.error) throw metadata.error
      await reload()
      onNotify('Cloud file deleted.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Cloud file could not be deleted.') }
    finally { setBusy('') }
  }

  if (!session) return <section className="panel-card ssc-panel"><h2>TIKORA Cloud, Family and Devices</h2><p>Sign in to use your private cloud storage, family group and device registry.</p></section>

  return <section className="page-stack ssc-root">
    <header className="panel-card ssc-heading"><span className="eyebrow">CONNECTED SERVICES</span><h2>TIKORA Cloud, Family & Devices</h2><p>Private cloud files, consent-based family membership and an opt-in device registry, all linked to your existing TIKORA account.</p></header>
    <nav className="ssc-tabs" aria-label="Connected services">
      <button type="button" className={tab === 'family' ? 'is-active' : ''} onClick={() => setTab('family')}>Family</button>
      <button type="button" className={tab === 'cloud' ? 'is-active' : ''} onClick={() => setTab('cloud')}>Cloud & Files</button>
      <button type="button" className={tab === 'devices' ? 'is-active' : ''} onClick={() => setTab('devices')}>My Devices</button>
    </nav>
    {error && <p className="ssc-error" role="alert">{error}</p>}
    {tab === 'family' && <div className="page-stack">
      <section className="panel-card ssc-card"><h3>Create your family group</h3><p>Family membership is invitation-based. Members must accept before joining. Only the group owner can manage membership and supervision controls in this initial release.</p>
        <div className="ssc-inline"><input className="text-field" maxLength={60} value={groupName} onChange={(event) => setGroupName(event.target.value)} aria-label="Family group name" /><button className="button button-primary" type="button" disabled={!!busy || !groupName.trim() || groups.length > 0} onClick={() => void createGroup()}>{busy === 'create-family' ? 'Creating…' : groups.length ? 'Group created' : 'Create family group'}</button></div>
      </section>
      {groups.map((group) => <section className="panel-card ssc-card" key={group.id}>
        <div className="ssc-card-heading"><div><h3>{group.name}</h3><p>Owner-managed family group</p></div><span className="ssc-count">{members.filter((member) => member.group_id === group.id).length} members</span>{group.owner_user_id === userId && <button className="button button-outline" type="button" disabled={!!busy} onClick={() => void archiveFamilyGroup(group)}>Archive group</button>}</div>
        <div className="ssc-invite-row"><input className="text-field" value={inviteUsername} onChange={(event) => setInviteUsername(event.target.value)} placeholder="TIKORA username" aria-label="Invite username" /><select className="text-field" value={inviteRole} onChange={(event) => setInviteRole(event.target.value)} aria-label="Invitation role"><option value="member">Member</option><option value="guardian">Guardian</option><option value="child">Child / supervised</option></select><button className="button button-primary" type="button" disabled={!!busy || !inviteUsername.trim()} onClick={() => void inviteMember(group)}>{busy === 'invite-family' ? 'Sending…' : 'Invite'}</button></div>
        <div className="ssc-list">{members.filter((member) => member.group_id === group.id).map((member) => <article key={member.id}>
          <div><strong>{member.user_id === userId ? 'You' : 'TIKORA member'}</strong><small>{member.role}</small></div>
          {member.role === 'child' && member.user_id !== userId && <div className="ssc-member-controls">
            <label><input type="checkbox" checked={memberSupervision[member.id] ?? member.supervision_enabled} onChange={(event) => setMemberSupervision((current) => ({ ...current, [member.id]: event.target.checked }))} /> Enable supervision</label>
            <label>Daily app limit (minutes)<input className="text-field" type="number" min="1" max="1440" value={memberLimits[member.id] ?? ''} onChange={(event) => setMemberLimits((current) => ({ ...current, [member.id]: event.target.value }))} placeholder="No limit" /></label>
            <button className="button button-outline" type="button" disabled={!!busy} onClick={() => void saveMemberControls(member)}>Save controls</button>
          </div>}
          {member.role !== 'owner' && (group.owner_user_id === userId || member.user_id === userId) && <button className="button button-outline" type="button" disabled={!!busy} onClick={() => void removeFamilyMember(member)}>{member.user_id === userId ? 'Leave group' : 'Remove member'}</button>}
        </article>)}</div>
        {outgoingInvitations.filter((invitation) => invitation.group_id === group.id).map((invitation) => <article className="ssc-outgoing-invite" key={invitation.id}><span>Pending invitation · {invitation.role}</span><button className="button button-outline" type="button" disabled={!!busy} onClick={() => void revokeFamilyInvitation(invitation)}>Revoke</button></article>)}
        <p className="ssc-note">Guardian invitations require the invited account to accept. Family controls store app-level supervision preferences; system-wide child restrictions require the child's device and OS family-control permissions. Guardian access does not expose private messages, payment credentials or private media.</p>
      </section>)}
      {invitations.map((invitation) => <section className="panel-card ssc-card" key={invitation.id}><h3>Family invitation</h3><p>Invitation to join as {invitation.role}. Expires {new Date(invitation.expires_at).toLocaleString()}.</p><div className="ssc-inline"><button className="button button-primary" type="button" disabled={!!busy} onClick={() => void respondInvitation(invitation, true)}>Accept</button><button className="button button-outline" type="button" disabled={!!busy} onClick={() => void respondInvitation(invitation, false)}>Decline</button></div></section>)}
      {!groups.length && !invitations.length && <p className="ssc-note">You have no family group or pending invitations yet.</p>}
    </div>}
    {tab === 'cloud' && <div className="page-stack">
      <section className="panel-card ssc-card"><div className="ssc-card-heading"><div><h3>TIKORA Cloud Files</h3><p>Files are encrypted on this device before upload using AES-256-GCM. Your recovery passphrase is never sent to TIKORA.</p></div><strong>{formatBytes(cloudBytes)} stored</strong></div>
        <label className="field-label" htmlFor="ssc-cloud-file">Choose a file (up to 100 MB)</label><input id="ssc-cloud-file" className="text-field" type="file" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} />
        <label className="field-label" htmlFor="ssc-cloud-passphrase">Encryption / recovery passphrase (minimum 12 characters)</label><input id="ssc-cloud-passphrase" className="text-field" type="password" autoComplete="new-password" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} />
        <button className="button button-primary" type="button" disabled={!!busy || !selectedFile || passphrase.length < 12} onClick={() => void uploadCloudFile()}>{busy === 'upload-cloud' ? 'Encrypting and uploading…' : 'Encrypt & upload'}</button>
        <p className="ssc-note">Keep your passphrase outside TIKORA. Losing it means the encrypted file cannot be recovered. This service stores files; it does not yet perform automatic full-device backups or iCloud/CloudKit synchronization.</p>
      </section>
      <section className="panel-card ssc-card"><h3>Your encrypted files</h3>{files.length ? <div className="ssc-list">{files.map((file) => <article key={file.id}><div><strong>{file.original_name}</strong><small>{formatBytes(file.size_bytes)} · {new Date(file.created_at).toLocaleDateString()}</small></div><div className="ssc-actions"><button className="button button-outline" type="button" disabled={!!busy || passphrase.length < 12} onClick={() => void downloadCloudFile(file)}>Decrypt & download</button><button className="button button-outline" type="button" disabled={!!busy} onClick={() => void deleteCloudFile(file)}>Delete</button></div></article>)}</div> : <p className="ssc-note">No cloud files uploaded yet.</p>}</section>
    </div>}
    {tab === 'devices' && <div className="page-stack">
      <section className="panel-card ssc-card"><h3>Register this device</h3><p>Registration links this browser or app installation to your signed-in TIKORA account. It does not grant remote control or operating-system unlock permissions.</p><div className="ssc-inline"><input className="text-field" maxLength={80} value={deviceName} onChange={(event) => setDeviceName(event.target.value)} placeholder="Device name (e.g. My phone)" aria-label="Device name" /><button className="button button-primary" type="button" disabled={!!busy} onClick={() => void registerDevice()}>{busy === 'register-device' ? 'Registering…' : 'Register this device'}</button></div></section>
      <section className="panel-card ssc-card"><h3>Linked TIKORA devices</h3>{devices.length ? <div className="ssc-list">{devices.map((device) => <article key={device.id}><div><strong>{device.device_name}</strong><small>{device.platform} · Last active {new Date(device.last_active_at).toLocaleString()}{device.revoked_at ? ' · Removed' : ''}</small></div>{!device.revoked_at && <div className="ssc-actions"><button className="button button-outline" type="button" disabled={!!busy} onClick={() => void updateLocation(device, !device.location_sharing_enabled)}>{device.location_sharing_enabled ? 'Stop location sharing' : 'Share one-time location'}</button><button className="button button-outline" type="button" disabled={!!busy} onClick={() => void removeDevice(device)}>Remove</button></div>}</article>)}</div> : <p className="ssc-note">No devices registered yet.</p>}</section>
      <p className="ssc-note">Location is captured only after you press Share one-time location and grant the browser/device permission. TIKORA does not track continuously. Removing a device clears its saved location and registry record, but does not remotely invalidate its OS or Supabase login session. Use Sign-in & Security to manage account access.</p>
    </div>}
  </section>
}
