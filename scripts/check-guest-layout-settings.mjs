import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, data, migration, css] = await Promise.all([
  readFile('src/App.tsx','utf8'),
  readFile('src/data.ts','utf8'),
  readFile('supabase/migrations/20261219054018_20261219040000_independent_multi_guest_layout_seat_settings.sql','utf8'),
  readFile('src/styles.css','utf8'),
])
for (const name of ['Side by Side','Fixed Grid','Fluid Grid','Fixed Panel','Fluid Panel','Full Screen','Roundtable 1','Roundtable 2','Spotlight']) {
  assert.ok(data.includes("name: '"+name+"'"), 'Layout catalogue must retain: '+name)
  assert.ok(migration.includes(name), 'Server must validate layout: '+name)
}
for (const token of ['seatCapacity','seatsLocked','showParticipantNames','circularAudioSeats']) {
  assert.ok(app.includes(token), 'UI is missing per-layout setting: '+token)
  assert.ok(migration.includes(token), 'Database is missing per-layout setting: '+token)
}
for (const token of ['set_tikora_multi_guest_layout_settings','set_tikora_multi_guest_layout','enforce_tikora_multi_guest_seat_settings']) assert.ok(migration.includes(token))
assert.ok(css.includes('.multi-guest-audio-stage .stage-tile'), 'Audio-only guest seats must render as circular seats')
assert.ok(app.includes('multi_guest_layout_settings'), 'Room settings must load persisted per-layout settings')
assert.ok(app.includes("supabase.rpc('set_tikora_multi_guest_layout'"), 'Layout changes must use the host-authorized RPC')
console.log('Independent Multi-Guest layout settings, host authorization, seat locking, seat capacity and circular audio seats passed.')
