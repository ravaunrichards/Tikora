import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'

const app = await readFile('src/App.tsx', 'utf8')

test('LIVE guest roster registers one Realtime channel per room', () => {
  const registrations = app.match(/\.channel\(\s*['"]tikora-live-guest-roster-/g) ?? []
  assert.equal(
    registrations.length,
    1,
    'The guest-roster channel must be registered once. A second registration reuses an already-subscribed channel and causes Supabase Realtime .on() to throw during React rendering.',
  )

  const rosterStart = app.indexOf("const cohostChannel = apiClient.channel('tikora-live-cohost-roster-' + roomId)")
  const rosterEnd = app.indexOf('return () =>', rosterStart)
  assert.ok(rosterStart >= 0 && rosterEnd > rosterStart, 'The shared LIVE roster effect must be present.')
  const rosterEffect = app.slice(rosterStart, rosterEnd)
  assert.ok(rosterEffect.includes("const guestChannel = apiClient.channel('tikora-live-guest-roster-' + roomId)"))
  assert.ok(rosterEffect.includes("table: 'live_guest_participants'"))
  assert.ok(rosterEffect.indexOf("table: 'live_guest_participants'") < rosterEffect.indexOf('.subscribe()'))
})
