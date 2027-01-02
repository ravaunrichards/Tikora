import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const creatorModule = readFileSync(new URL('../src/modules/creator/index.ts', import.meta.url), 'utf8')
const component = readFileSync(new URL('../src/ShortDrama.tsx', import.meta.url), 'utf8')
const migration = readFileSync(new URL('../supabase/migrations/140_Short_Drama.sql', import.meta.url), 'utf8')

test('Short Drama is registered and visible in Tikora navigation', () => {
  assert.ok(app.includes("from './modules/creator'"))
  assert.ok(creatorModule.includes("export { default as ShortDrama } from '../../ShortDrama'"))
  assert.match(app, /'short-drama'/)
  assert.match(app, /label: 'Short Drama'/)
  assert.match(app, /screen === 'short-drama'.*<ShortDrama session=\{session\}/)
})

test('Short Drama provides real series discovery and episode playback', () => {
  assert.match(component, /from\('short_drama_series'\)/)
  assert.match(component, /from\('short_drama_episodes'\)/)
  assert.match(component, /<video controls playsInline/)
  assert.match(component, /selectedSeries/)
})

test('Short Drama publishing requires Tikora authentication and validates video uploads', () => {
  assert.match(component, /if \(!session \|\| !supabase\)/)
  assert.match(component, /250 \* 1024 \* 1024/)
  assert.match(component, /video\/mp4.*video\/webm.*video\/quicktime/)
  assert.match(component, /short-drama-videos/)
})

test('Short Drama migration protects creator writes and scopes video uploads to owner folders', () => {
  assert.match(migration, /alter table public\.short_drama_series enable row level security/i)
  assert.match(migration, /alter table public\.short_drama_episodes enable row level security/i)
  assert.match(migration, /creator_id = auth\.uid\(\)/i)
  assert.match(migration, /storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/i)
  assert.match(migration, /file_size_limit/)
  assert.match(migration, /video\/mp4.*video\/webm.*video\/quicktime/)
})
