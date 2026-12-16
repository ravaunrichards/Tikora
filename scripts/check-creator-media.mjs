import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = await readFile('src/App.tsx', 'utf8')
const data = await readFile('src/data.ts', 'utf8')
const migration = await readFile('supabase/migrations/20261216051028_026_post_audio_soundtracks.sql', 'utf8')
const packageJson = JSON.parse(await readFile('package.json', 'utf8'))
const workflow = await readFile('.github/workflows/ci.yml', 'utf8')

const requiredAppSnippets = [
  'capture="environment"',
  'accept="audio/*"',
  'function selectPostMedia(selected: File | undefined)',
  'function selectPostSoundtrack(selected: File | undefined)',
  'soundtrack_path: soundtrackPath ?? null',
  'signedSoundtrackUrl ? { soundtrackUrl: signedSoundtrackUrl }',
  'soundtrackUrl: signedUrls.get(row.soundtrack_path)',
  '<audio src={post.soundtrackUrl} controls preload="none"',
  'postSoundtrackUrl',
]
for (const snippet of requiredAppSnippets) {
  assert.ok(app.includes(snippet), 'App.tsx is missing creator media wiring: ' + snippet)
}
assert.ok(!/<audio[^>]*\bautoPlay\b/i.test(app), 'Post soundtracks must never autoplay')
assert.ok(data.includes('soundtrackUrl?: string'), 'FeedPost must expose the soundtrack URL')

const requiredMigrationSnippets = [
  'add column if not exists soundtrack_path text',
  "where id = 'tikora-media'",
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'p.soundtrack_path = storage.objects.name',
  'p.author_id = auth.uid()',
  "p.visibility = 'public'",
  "p.visibility = 'followers'",
  'f.follower_id = auth.uid()',
]
for (const snippet of requiredMigrationSnippets) {
  assert.ok(migration.includes(snippet), 'Migration 026 is missing: ' + snippet)
}

assert.equal(packageJson.scripts['check:creator-media'], 'node scripts/check-creator-media.mjs')
assert.ok(workflow.includes('npm run check:creator-media'), 'CI must run the creator media regression check')

console.log('Creator camera capture, private soundtrack storage, audience RLS and feed playback checks passed.')
