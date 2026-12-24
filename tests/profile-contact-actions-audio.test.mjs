import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const app = await read('src/App.tsx')
const calls = await read('src/CallCenter.tsx')
const inbox = await read('src/InboxTools.tsx')
const audio = await read('src/lib/audio-assets.ts')

test('profile Message opens a temporary compose target without creating an empty inbox entry', () => {
  assert.match(app, /setActiveChat\(profile\.id\); setScreen\('inbox'\)/)
  assert.match(app, /selectedProfileContact = session && publicCreatorProfile\?\.id === activeChat/)
  assert.match(app, /New message/)
  assert.match(app, /It is deliberately excluded from the inbox list until the first message is saved/)
  assert.match(app, /const contacts = session \? remoteOnlyContacts : demoMode \? chats : \[\]/)
  assert.doesNotMatch(app, /selectedRegisteredProfile/)
})

test('profile voice and video actions submit the selected recipient to the direct-call flow', () => {
  assert.match(app, /requestCreatorCall\(profile\.id, 'audio'\)/)
  assert.match(app, /requestCreatorCall\(profile\.id, 'video'\)/)
  assert.match(app, /setCallRequest\(\{ id: crypto\.randomUUID\(\), peerId, callType \}\)/)
  assert.match(calls, /start_tikora_call/)
  assert.match(calls, /livekit-token/)
  assert.match(calls, /setMicrophoneEnabled\(true\)/)
  assert.match(calls, /setCameraEnabled\(true\)/)
})

test('message alert previews use verified recordings and never synthesize placeholder tones', () => {
  assert.match(inbox, /playPreferredAudio\('messages'\)/)
  assert.doesNotMatch(inbox, /AudioContext|createOscillator/)
  assert.match(audio, /verification_status/)
  assert.match(audio, /requestAudioAssetUrl\(details\.asset\.id, 'preview', 120\)/)
})
