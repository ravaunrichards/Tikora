import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/252_Tikora_Adaptive_Discovery_Engine.sql', import.meta.url), 'utf8')
const hub = await readFile(new URL('../src/DiscoveryHub.tsx', import.meta.url), 'utf8')
const manifest = JSON.parse(await readFile(new URL('../supabase/migration-manifest.json', import.meta.url), 'utf8'))

test('adaptive discovery migration extends existing preferences without creating a duplicate profile system', () => {
  assert.match(migration, /alter table public\.user_recommendation_preferences\s+add column if not exists content_vibes/i)
  assert.match(migration, /create or replace function public\.set_tikora_adaptive_feed_preferences/i)
  assert.match(migration, /on conflict \(user_id\) do update/i)
  assert.match(migration, /grant execute on function public\.set_tikora_adaptive_feed_preferences[\s\S]*to authenticated/i)
  assert.ok(manifest.entries.some((entry) => entry.sequence === 252 && entry.file === '252_Tikora_Adaptive_Discovery_Engine.sql'))
})

test('ranking learns from the signed-in viewer own meaningful interactions', () => {
  for (const source of ['post_view_events', 'post_likes', 'post_bookmarks', 'post_reposts', 'public.comments']) {
    assert.ok(migration.includes(source), 'Missing first-party signal source: ' + source)
  }
  assert.match(migration, /interval '30 days'/)
  assert.match(migration, /interval '90 days'/)
  assert.match(migration, /viewer_signal_tokens/)
  assert.equal(migration.split('where (select personalized from viewer) and').length - 1, 5, 'opt-out must prevent reading every history signal source')
  assert.match(hub, /onTimeUpdate=\{\(event\) => reportVideoProgress\(event\.currentTarget\)\}/)
  assert.match(hub, /video\.played\.end\(index\) - video\.played\.start\(index\)/)
})

test('interest matching covers post topic, body and hashtags and supports content-vibe choices', () => {
  assert.match(migration, /private\.tikora_recommendation_text_matches/i)
  assert.match(migration, /coalesce\(array_to_string\(hashtags, ' '\), ''\)/)
  for (const vibe of ['funny', 'uplifting', 'calm', 'learning', 'energetic', 'creative']) assert.ok(migration.includes("'" + vibe + "'"))
  assert.match(hub, /What kinds of content would you like more of\?/)
  assert.match(hub, /set_tikora_adaptive_feed_preferences/)
  assert.match(hub, /content_vibes/)
})

test('personalization opt-out, creator diversity and privacy safeguards remain enforced', () => {
  assert.match(migration, /when \(select personalized from viewer\) then/i)
  assert.match(migration, /partition by author_id/i)
  assert.match(migration, /creator_position = 1 then 1\.0 else 0\.72/i)
  for (const safeguard of ['public.is_tikora_account_active(p.author_id)', 'public.is_tikora_user_blocked(p.author_id)', 'ap.profile_private', 'public.post_recommendation_feedback']) {
    assert.ok(migration.includes(safeguard), 'Missing retained safeguard: ' + safeguard)
  }
})

test('the UI describes content-vibe choices transparently and avoids covert emotion claims', () => {
  assert.match(hub, /not an AI assessment of your emotions or mental health/)
  assert.match(hub, /does not read facial expressions, listen to your microphone, or inspect private messages/)
  assert.match(hub, /Select up to three/)
})
