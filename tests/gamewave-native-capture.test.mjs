import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const tokenFunction = await readFile('supabase/functions/livekit-token/index.ts', 'utf8')
const nativePlugin = await readFile('android-native/GameWaveCapturePlugin.kt', 'utf8')
const nativeBridge = await readFile('src/lib/gamewave-native.ts', 'utf8')
const featureBridge = await readFile('src/TikoraGameWaveFeature.tsx', 'utf8')

test('GameWave Android screen token is bound to an active authenticated room member', () => {
  assert.match(tokenFunction, /gameWaveRoomId\?: string/)
  assert.match(tokenFunction, /mediaSource !== 'android_screen'/)
  assert.match(tokenFunction, /body\.roomName\?\.trim\(\) !== expectedRoomName/)
  assert.match(tokenFunction, /from\('gamewave_rooms'\)/)
  assert.match(tokenFunction, /from\('gamewave_room_members'\)/)
  assert.match(tokenFunction, /membership\.state !== 'connected'/)
  assert.match(tokenFunction, /from\('gamewave_room_media_permissions'\)/)
  assert.match(tokenFunction, /mediaPermissions\?\.allow_screen_share !== true/)
})

test('GameWave Android token can publish only screen video and cannot subscribe or publish data', () => {
  assert.match(tokenFunction, /room: expectedRoomName,[\s\S]{0,220}canPublishSources: \[TrackSource\.SCREEN_SHARE\]/)
  assert.match(tokenFunction, /canPublishData: false/)
  assert.match(tokenFunction, /canSubscribe: false/)
})

test('Android plugin sends the GameWave room ID while preserving the original LIVE payload', () => {
  assert.match(nativePlugin, /val gameWaveRoomId = call\.getString\("gameWaveRoomId"\)/)
  assert.match(nativePlugin, /roomName != "gamewave-\$gameWaveRoomId"/)
  assert.match(nativePlugin, /if \(gameWaveRoomId != null\) request\.put\("gameWaveRoomId", gameWaveRoomId\)/)
  assert.match(nativePlugin, /\.put\("mediaSource", "android_screen"\)/)
  assert.match(nativeBridge, /gameWaveRoomId\?: string/)
})

test('TIKORA parent bridge validates the exact GameWave iframe before native plugin access', () => {
  assert.match(featureBridge, /event\.origin !== GAMEWAVE_ORIGIN/)
  assert.match(featureBridge, /event\.source !== frameRef\.current\?\.contentWindow/)
  assert.match(featureBridge, /GAMEWAVE_NATIVE_CAPTURE_REQUEST_V1/)
  assert.match(featureBridge, /gameWaveRoomId: roomId/)
  assert.match(featureBridge, /supabaseAnonKey: publishableKey/)
  assert.match(featureBridge, /accessToken/)
})
