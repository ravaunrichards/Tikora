import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.1'
import { Room, RoomEvent, ConnectionState } from 'https://esm.sh/livekit-client@2.26.3'

const $ = (id) => document.getElementById(id)
const state = { supabase: null, room: null, roomCode: '', owner: false, camera: false, microphone: false, screen: false, localTracks: new Map() }
const configKey = 'tikora-livekit-lab-config'
const saved = (() => { try { return JSON.parse(localStorage.getItem(configKey) || '{}') } catch { return {} } })()
$('supabaseUrl').value = saved.url || 'https://wqakxkumflxptmhwktoz.supabase.co'
$('supabaseKey').value = saved.key || ''
$('displayName').value = localStorage.getItem('tikora-livekit-lab-name') || ''

function log(message, kind = 'info') {
  const item = document.createElement('li')
  const label = document.createElement('span')
  const time = document.createElement('time')
  label.textContent = (kind === 'error' ? 'ERROR · ' : kind === 'success' ? 'OK · ' : '') + message
  time.textContent = new Date().toLocaleTimeString()
  item.append(label, time)
  $('eventLog').prepend(item)
  while ($('eventLog').children.length > 80) $('eventLog').lastElementChild.remove()
}
function showMessage(id, message, error = false) {
  const el = $(id); el.textContent = message; el.classList.remove('hidden','error')
  if (error) el.classList.add('error')
}
function setBadge(text, status = 'neutral') {
  const badge = $('connectionBadge'); badge.textContent = text; badge.className = 'pill ' + status
}
function setHealth(id, value, detail) { $(id).textContent = value; $(id.replace('Status','Detail')).textContent = detail }
function client() {
  if (!state.supabase) throw new Error('Connect to Supabase and sign in first.')
  return state.supabase
}
function saveConfig() {
  const url = $('supabaseUrl').value.trim().replace(/\/$/, '')
  const key = $('supabaseKey').value.trim()
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) || !key) throw new Error('Enter a valid Supabase project URL and public anon/publishable key.')
  localStorage.setItem(configKey, JSON.stringify({ url, key }))
  state.supabase = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  log('Supabase project settings saved in this browser.', 'success')
}
function updateButtons(connected) {
  for (const id of ['cameraBtn','micBtn','screenBtn','leaveBtn']) $(id).disabled = !connected
  $('closeRoomBtn').disabled = !connected || !state.owner
  $('sendChatBtn').disabled = !connected
  $('copyRoomBtn').disabled = !state.roomCode
  $('createRoomBtn').disabled = connected
  $('joinRoomBtn').disabled = connected
  $('roomState').textContent = connected ? 'LIVE connected' : 'Offline'
  $('roomState').className = 'pill ' + (connected ? 'good' : 'neutral')
}
function tileFor(identity, label) {
  let tile = document.querySelector('[data-identity="' + CSS.escape(identity) + '"]')
  if (!tile) {
    tile = document.createElement('div'); tile.className = 'video-tile'; tile.dataset.identity = identity
    const name = document.createElement('span'); name.className = 'tile-name'; name.textContent = label || identity
    tile.append(name); $('videoGrid').querySelector('.empty-stage')?.remove(); $('videoGrid').append(tile)
  }
  return tile
}
function attachTrack(track, participant, isLocal = false) {
  const identity = participant.identity
  const tile = tileFor(identity, isLocal ? 'You · ' + ($('displayName').value.trim() || identity) : (participant.name || identity))
  const element = track.attach()
  if (element instanceof HTMLVideoElement) { element.autoplay = true; element.playsInline = true; element.muted = isLocal }
  tile.insertBefore(element, tile.firstChild)
}
function detachTrack(track) { for (const element of track.detach()) element.remove() }
function renderEmpty() {
  if ($('videoGrid').children.length) return
  const empty = document.createElement('div'); empty.className = 'empty-stage'
  empty.innerHTML = '<span class="empty-icon">◎</span><strong>Your test stage is ready</strong><small>Create a test LIVE or join using a room code.</small>'
  $('videoGrid').append(empty)
}
function updateParticipants() {
  const room = state.room
  $('participantCount').textContent = room ? (room.remoteParticipants.size + 1) + ' participant(s)' : '0 participants'
}
function appendChat(sender, text) {
  const container = $('chatMessages')
  if (container.querySelector('.muted')) container.replaceChildren()
  const line = document.createElement('div'); line.className = 'chat-message'
  const name = document.createElement('b'); name.textContent = sender + ':'
  const message = document.createElement('span'); message.textContent = text
  line.append(name, message); container.append(line); container.scrollTop = container.scrollHeight
}
async function sendChatMessage() {
  const text = $('chatInput').value.trim()
  if (!text || !state.room) return
  await state.room.localParticipant.publishData(
    new TextEncoder().encode(JSON.stringify({ type: 'tikora-livekit-test-chat', text })),
    { reliable: true },
  )
  appendChat('You', text)
  $('chatInput').value = ''
  log('Sent LiveKit data-channel message.', 'success')
}
async function invokeFunction(name, body) {
  const { data, error } = await client().functions.invoke(name, { body })
  if (error) {
    const context = error.context
    let detail = error.message
    try { if (context?.json) { const payload = await context.json(); detail = payload.error || detail } } catch {}
    throw new Error(detail)
  }
  if (data?.error) throw new Error(data.error)
  return data
}
async function connectRoom(action, roomName = '') {
  if (state.room) throw new Error('Leave the current test LIVE before opening another room.')
  const data = await invokeFunction('livekit-test-session', { action, roomName })
  if (!data?.url || !data?.token || !data?.roomName) throw new Error('Tikora test service did not return a LiveKit room token.')
  const room = new Room({ adaptiveStream: true, dynacast: true })
  state.room = room; state.roomCode = data.roomName; state.owner = data.owner === true
  room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => { attachTrack(track, participant); log('Receiving ' + track.kind + ' from ' + participant.identity, 'success') })
  room.on(RoomEvent.TrackUnsubscribed, (track) => { detachTrack(track); log('A remote media track was removed.') })
  room.on(RoomEvent.ParticipantConnected, (participant) => { updateParticipants(); log(participant.identity + ' joined the test room.', 'success') })
  room.on(RoomEvent.ParticipantDisconnected, (participant) => { updateParticipants(); log(participant.identity + ' left the test room.') })
  room.on(RoomEvent.DataReceived, (payload, participant) => {
    try {
      const message = JSON.parse(new TextDecoder().decode(payload))
      if (message?.type !== 'tikora-livekit-test-chat' || typeof message.text !== 'string') return
      appendChat(participant?.identity || 'Participant', message.text)
    } catch { log('Received an unreadable data-channel message.', 'error') }
  })
  room.on(RoomEvent.LocalTrackPublished, (publication) => { if (publication.track) attachTrack(publication.track, room.localParticipant, true); log('Published local ' + publication.kind + ' track.', 'success') })
  room.on(RoomEvent.LocalTrackUnpublished, (publication) => { if (publication.track) detachTrack(publication.track) })
  room.on(RoomEvent.ConnectionStateChanged, (connectionState) => { log('LiveKit connection state: ' + connectionState); setBadge(connectionState === ConnectionState.Connected ? 'LiveKit connected' : connectionState, connectionState === ConnectionState.Connected ? 'good' : 'neutral') })
  room.on(RoomEvent.Disconnected, (reason) => { log('Disconnected from LiveKit: ' + (reason || 'connection ended')); cleanupRoomUi() })
  try {
    await room.connect(data.url, data.token, { autoSubscribe: true })
    $('roomCode').value = data.roomName
    updateButtons(true); updateParticipants(); setBadge('LiveKit connected', 'good')
    showMessage('roomMessage', 'Connected to isolated test room: ' + data.roomName)
    log('Connected to test room ' + data.roomName + '.', 'success')
    return room
  } catch (error) {
    state.room = null; state.roomCode = ''; state.owner = false
    await room.disconnect().catch(() => {})
    throw error
  }
}
function cleanupRoomUi() {
  state.room = null; state.roomCode = ''; state.owner = false
  state.camera = false; state.microphone = false; state.screen = false
  $('cameraBtn').textContent = 'Enable camera'; $('micBtn').textContent = 'Enable microphone'; $('screenBtn').textContent = 'Share screen'
  $('closeRoomBtn').classList.add('hidden'); $('videoGrid').replaceChildren(); renderEmpty()
  $('chatMessages').replaceChildren(); const emptyChat=document.createElement('span'); emptyChat.className='muted'; emptyChat.textContent='No test messages yet.'; $('chatMessages').append(emptyChat)
  updateButtons(false); updateParticipants(); setBadge('Not connected','neutral')
}
async function requireMediaSupport() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera and microphone require HTTPS and a supported browser.')
}
async function runHealth() {
  const session = await client().auth.getSession()
  if (!session.data.session) throw new Error('Your Tikora session has expired. Sign in again.')
  setHealth('authStatus','Authenticated',session.data.session.user.email || 'Tikora account session active')
  setHealth('mediaStatus',navigator.mediaDevices?.getUserMedia ? 'Supported' : 'Unavailable',navigator.mediaDevices?.getDisplayMedia ? 'Camera, microphone and screen capture APIs available' : 'Camera and microphone APIs available; screen capture may not be supported')
  let diagError = ''
  try {
    const diagnostics = await invokeFunction('provider-diagnostics', {})
    const livekit = diagnostics?.providers?.livekit
    setHealth('providerStatus',livekit?.connected ? 'Connected' : livekit?.configured ? 'Rejected' : 'Not configured',livekit?.detail || 'No LiveKit diagnostics returned')
  } catch (error) {
    diagError = error.message
    setHealth('providerStatus','Unavailable',diagError)
  }
  const productionRoom = $('productionRoom').value.trim()
  if (productionRoom) {
    try {
      const result = await invokeFunction('livekit-token', { roomName: productionRoom, canPublish: true })
      setHealth('tokenStatus',result?.token ? 'Passed' : 'No token','Production token endpoint issued a token for this room.')
    } catch (error) { setHealth('tokenStatus','Failed',error.message) }
  } else {
    setHealth('tokenStatus','Not tested','Enter an active production room name below to test the existing Tikora token endpoint.')
  }
  showMessage('healthMessage',diagError ? 'Provider check completed with an issue: ' + diagError : 'Health checks completed. Review each result above.')
  log('Service health checks completed.', diagError ? 'error' : 'success')
}
$('saveConfigBtn').addEventListener('click', () => { try { saveConfig(); showMessage('healthMessage','Supabase project settings saved. Sign in to continue.'); } catch(e) { showMessage('healthMessage',e.message,true) } })
$('signInBtn').addEventListener('click', async () => {
  try {
    if (!state.supabase) saveConfig()
    const { data, error } = await client().auth.signInWithPassword({ email:$('email').value.trim(), password:$('password').value })
    if (error) throw error
    $('setupPanel').classList.add('hidden'); $('workspace').classList.remove('hidden'); $('signOutBtn').classList.remove('hidden')
    setHealth('authStatus','Authenticated',data.user?.email || 'Tikora account session active')
    log('Signed in to Tikora Supabase.', 'success'); setBadge('Signed in','good')
    void runHealth().catch(e=>log('Initial health check: '+e.message,'error'))
  } catch(e) { showMessage('healthMessage',e.message,true); log(e.message,'error') }
})
$('signOutBtn').addEventListener('click', async () => {
  try { if (state.room) await leaveRoom(false); await client().auth.signOut({ scope: 'local' }); $('workspace').classList.add('hidden'); $('setupPanel').classList.remove('hidden'); $('signOutBtn').classList.add('hidden'); setBadge('Signed out'); log('Signed out.') } catch(e) { log(e.message,'error') }
})
$('healthBtn').addEventListener('click', async () => { try { await runHealth() } catch(e) { showMessage('healthMessage',e.message,true); log(e.message,'error') } })
$('createRoomBtn').addEventListener('click', async () => {
  try { localStorage.setItem('tikora-livekit-lab-name',$('displayName').value.trim()); await connectRoom('create') ; $('closeRoomBtn').classList.remove('hidden') }
  catch(e) { showMessage('roomMessage',e.message,true); log(e.message,'error') }
})
$('joinRoomBtn').addEventListener('click', async () => {
  try { const code=$('roomCode').value.trim(); if(!code) throw new Error('Enter the test room code you want to join.'); await connectRoom('join',code) }
  catch(e) { showMessage('roomMessage',e.message,true); log(e.message,'error') }
})
$('copyRoomBtn').addEventListener('click', async () => { try { await navigator.clipboard.writeText(state.roomCode || $('roomCode').value); showMessage('roomMessage','Room code copied. Share it with another signed-in tester.'); } catch { showMessage('roomMessage','Copy is unavailable; select and copy the room code manually.',true) } })
$('cameraBtn').addEventListener('click', async () => {
  try { await requireMediaSupport(); state.camera=!state.camera; await state.room.localParticipant.setCameraEnabled(state.camera); $('cameraBtn').textContent=state.camera?'Turn camera off':'Enable camera'; log(state.camera?'Camera enabled.':'Camera disabled.', 'success') }
  catch(e) { state.camera=false; $('cameraBtn').textContent='Enable camera'; log(e.message,'error'); showMessage('roomMessage',e.message,true) }
})
$('micBtn').addEventListener('click', async () => {
  try { await requireMediaSupport(); state.microphone=!state.microphone; await state.room.localParticipant.setMicrophoneEnabled(state.microphone); $('micBtn').textContent=state.microphone?'Mute microphone':'Enable microphone'; log(state.microphone?'Microphone enabled.':'Microphone muted.','success') }
  catch(e) { state.microphone=false; $('micBtn').textContent='Enable microphone'; log(e.message,'error'); showMessage('roomMessage',e.message,true) }
})
$('screenBtn').addEventListener('click', async () => {
  try {
    if(!state.screen) { if(!navigator.mediaDevices?.getDisplayMedia) throw new Error('Screen sharing is not supported in this browser/device.'); await state.room.localParticipant.setScreenShareEnabled(true,{audio:true,contentHint:'motion'}); state.screen=true; $('screenBtn').textContent='Stop screen share'; log('Screen sharing started.','success') }
    else { await state.room.localParticipant.setScreenShareEnabled(false); state.screen=false; $('screenBtn').textContent='Share screen'; log('Screen sharing stopped.','success') }
  } catch(e) { showMessage('roomMessage',e.message,true); log(e.message,'error') }
})
async function leaveRoom(closeOwned) {
  const room=state.room; if(!room) return
  const code=state.roomCode; const shouldClose=closeOwned && state.owner
  await room.disconnect(); cleanupRoomUi()
  if(shouldClose) {
    try { await invokeFunction('livekit-test-session',{action:'close',roomName:code}); log('Test room ended and removed from LiveKit.','success') }
    catch(e) { log('Disconnected, but room cleanup failed: '+e.message,'error') }
  } else log('Left the test LIVE.')
}
$('leaveBtn').addEventListener('click', async () => { try { await leaveRoom(false) } catch(e) { log(e.message,'error') } })
$('closeRoomBtn').addEventListener('click', async () => { try { await leaveRoom(true) } catch(e) { log(e.message,'error') } })
$('sendChatBtn').addEventListener('click', async () => { try { await sendChatMessage() } catch(e) { log('Chat send failed: '+e.message,'error') } })
$('chatInput').addEventListener('keydown', (event) => { if(event.key === 'Enter') void sendChatMessage().catch(e=>log('Chat send failed: '+e.message,'error')) })
$('clearLogBtn').addEventListener('click', () => $('eventLog').replaceChildren())
const productionField=document.createElement('div'); productionField.className='field-grid production-field'; productionField.innerHTML='<label>Active production LIVE room name (optional)<input id="productionRoom" type="text" placeholder="Enter an active room you host or co-host" spellcheck="false" /></label><div class="field-note">This check uses the existing Tikora livekit-token endpoint. It does not join or publish to the production room.</div>'
$('healthBtn').parentElement.before(productionField)
if (saved.url && saved.key) {
  try { state.supabase=createClient(saved.url,saved.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}); const {data}=await state.supabase.auth.getSession(); if(data.session){$('setupPanel').classList.add('hidden');$('workspace').classList.remove('hidden');$('signOutBtn').classList.remove('hidden');setBadge('Session restored','good');void runHealth().catch(e=>log(e.message,'error'))} } catch(e) { log('Saved project configuration could not be restored: '+e.message,'error') }
}
renderEmpty(); updateButtons(false)
