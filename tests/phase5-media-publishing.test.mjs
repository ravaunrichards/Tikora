import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const component = await readFile('src/MediaPublishingStudio.tsx', 'utf8')
const migration = await readFile('supabase/migrations/091_Media_Publishing.sql', 'utf8')
const app = await readFile('src/App.tsx', 'utf8')
const creatorModule = await readFile('src/modules/creator/index.ts', 'utf8')

for (const snippet of [
  "storage.from('tikora-media').upload(path, file",
  '/storage/v1/upload/resumable',
  "'Tus-Resumable': '1.0.0'",
  "'Upload-Offset': String(offset)",
  'chunkSize = 6 * 1024 * 1024',
  "from('post_drafts')",
  "from('post_draft_media_items')",
  "from('post_media_items')",
  "from('creator_playlists')",
  "from('creator_playlist_items')",
  'setVoiceoverFile',
  'setSubtitleFile',
  'subtitle_path: subtitlePath',
  'soundtrack_path: soundtrackPath',
  "from('posts').insert",
  "from('profiles').select('id,username').in('username', handles)",
  "status === 'scheduled'",
  'hashtags: hashtagsFrom(caption)',
  'mentioned_user_ids: mentions',
  "storage.from('tikora-media').remove(paths)",
]) {
  assert.ok(component.includes(snippet), 'Media publishing is missing: ' + snippet)
}

for (const snippet of [
  'create table if not exists public.post_media_items',
  'create table if not exists public.media_processing_jobs',
  'add column if not exists soundtrack_path text',
  'create table if not exists public.licensed_music_usage_jobs',
  'claim_next_tikora_music_usage_job()',
  'enqueue_tikora_licensed_music_usage()',
  'after insert or update of status, licensed_music_track_ids on public.posts',
  'public.claim_next_tikora_media_job()',
  'for update skip locked',
  'enqueue_tikora_video_processing_job()',
  'after insert on public.posts',
  'create table if not exists public.post_drafts',
  'create table if not exists public.post_draft_media_items',
  'grant select, insert, delete on table public.post_media_items to authenticated',
  'grant select, insert, update, delete on table public.post_drafts to authenticated',
  'grant select, insert, delete on table public.post_draft_media_items to authenticated',
  'grant select, insert, update, delete on table public.creator_playlists to authenticated',
  'create policy "published posts are visible to their audience"',
  "status = 'published' and visibility = 'public'",
  "('posts','comments','messages','profiles','stories','drafts')",
  'create policy "Tikora story media visible to story audience"',
  'create policy "Tikora draft media visible to its owner"',
  'create policy "Tikora primary post media visible to post audience"',
  "(storage.foldername(name))[1] in ('posts','drafts')",
  'create policy "Tikora published carousel media visible to post audience"',
  'drop policy if exists "Tikora post media visible to post audience" on storage.objects',
  "p.status = 'published'",
  'drop policy if exists "Tikora post soundtrack visible to post audience" on storage.objects',
  'private.publish_due_tikora_posts()',
  'tikora-publish-scheduled-posts',
  'private.notify_tikora_post_mentions()',
  "as '" + String.fromCharCode(10) + "declare",
  'create table if not exists public.creator_playlists',
  'create table if not exists public.creator_playlist_items',
  'subtitle_path text',
  "allowed_mime_types, 'text/vtt'",
  'Tikora post subtitles visible to post audience',
  'Tikora draft supporting media visible to owner',
  'playlist items visible with playlist and post audience',
  'file_size_limit = 262144000',
]) {
  assert.ok(migration.includes(snippet), 'Phase 5 migration is missing: ' + snippet)
}

assert.match(app, /from '\.\/modules\/creator'/)
assert.match(creatorModule, /export \{ default as MediaPublishingStudio \} from '\.\.\/\.\.\/MediaPublishingStudio'/)
assert.ok(app.includes("studioTab === 'Publishing' && <MediaPublishingStudio"))
assert.ok(app.includes("from('post_media_items').select('id,post_id,storage_path,media_type,position')"), 'The feed must hydrate uploaded carousel media.')
assert.ok(app.includes(".order('published_at', { ascending: false })"), 'Scheduled posts must sort by their actual release time.')
assert.ok(app.includes('post.mediaItems.map((item, index)'), 'The feed must render every carousel item.')
assert.ok(app.includes('post.subtitleUrl'), 'Published videos must render attached subtitle tracks.')
assert.ok(!app.includes('Clip edit prepared in local draft preview'), 'Do not present a fake video-edit completion result.')
assert.ok(component.includes("from('creator_playlists')"), 'Creator collections must load from the database.')
assert.ok(component.includes("from('creator_playlist_items')"), 'Creator collections must persist their post membership.')
assert.ok(component.includes('function createPlaylist()'), 'Creators must be able to create collections.')
console.log('Phase 5 media publishing, resumable uploads, drafts, carousel assets, mentions and scheduling checks passed.')
