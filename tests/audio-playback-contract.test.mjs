import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const player = await read('src/lib/audio-assets.ts')
const app = await read('src/App.tsx')
const calls = await read('src/CallCenter.tsx')
const inbox = await read('src/InboxTools.tsx')

test('preferred playback serializes event cues through one player', () => {
  assert.match(player, /let activeAudioPlayer: HTMLAudioElement \| null/)
  assert.match(player, /let playbackSequence = 0/)
  assert.match(player, /player\.pause\(\)/)
  assert.match(player, /player\.play\(\)/)
  assert.match(player, /export function stopPreferredAudio\(\)/)
})

test('preferred playback respects authenticated preference and verified metadata', () => {
  assert.match(player, /preferences_get/)
  assert.match(player, /preference\?\.enabled/)
  assert.match(player, /action: 'metadata', assetId: preference\.asset_id/)
  assert.match(player, /details\.available/)
  assert.match(player, /requestAudioAssetUrl\(details\.asset\.id, 'preview', 120\)/)
})

test('supported media formats are capability checked instead of assumed', () => {
  assert.match(player, /audio\/mpeg/)
  assert.match(player, /audio\/ogg/)
  assert.match(player, /audio\/wav/)
  assert.match(player, /audio\/flac/)
  assert.match(player, /audio\/mp4/)
  assert.match(player, /canPlayType/)
})

test('calls, messages, gifts, reactions and interface feedback request category sounds', () => {
  assert.match(calls, /call\.status === 'ringing' && \(call\.callee_id === userId \|\| call\.caller_id === userId\)/)
  assert.match(calls, /playPreferredAudio\(category\)/)
  assert.match(calls, /startTikoraCallRingtone\(ringing\.callee_id === userId \? 'incoming' : 'outgoing'\)/)
  assert.match(calls, /stopTikoraCallRingtone\(\)/)
  assert.match(player, /player\.loop = category === 'ringtones' \|\| category === 'video_call_ringtones'/)
  assert.match(inbox, /playPreferredAudio\('messages'\)/)
  assert.match(app, /playPreferredAudio\('virtual_gifts'\)/)
  assert.match(app, /playPreferredAudio\('voice_reactions'\)/)
  assert.match(app, /playPreferredAudio\('notifications'\)/)
  assert.match(app, /payload\.eventType === 'INSERT' && pushNotificationsEnabled/)
  assert.match(app, /playPreferredAudio\('interface_feedback'\)/)
})

test('audio cues remain optional and do not enter the LiveKit media pipeline', () => {
  assert.match(player, /catch \{[\s\S]*?Optional cues never block/)
  assert.doesNotMatch(player, /RoomEvent|localParticipant|publishTrack/)
})
