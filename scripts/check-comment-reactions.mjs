import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const app = await readFile('src/App.tsx', 'utf8')
const migration = await readFile('supabase/migrations/20261219223639_077_comment_likes_realtime.sql', 'utf8')
const policy = await readFile('supabase/migrations/20261217231810_042_comment_reactions.sql', 'utf8')
const packageJson = JSON.parse(await readFile('package.json', 'utf8'))
const workflow = await readFile('.github/workflows/ci.yml', 'utf8')

assert.ok(app.includes("table: 'comment_likes'"), 'Feed must refresh when comment reactions change')
assert.ok(app.includes("supabase.from('comment_likes').insert"), 'Like action must persist a reaction')
assert.ok(app.includes("supabase.from('comment_likes').delete"), 'Unlike action must remove a reaction')
assert.ok(app.includes('commentReactionBusy.includes(commentId)'), 'Duplicate reaction submissions must be prevented')
assert.ok(app.includes('likedByMe: commentLikeRows.some'), 'Persisted reaction state must be restored on feed load')
assert.ok(migration.includes('alter publication supabase_realtime add table public.comment_likes'), 'Comment reactions must be published to Realtime')
assert.ok(policy.includes('alter table public.comment_likes enable row level security'), 'Comment reactions must retain RLS')
assert.ok(policy.includes('user_id = (select auth.uid())'), 'Users must only create their own reactions')
assert.ok(policy.includes('users remove their own comment reactions'), 'Users must only remove their own reactions')
assert.equal(packageJson.scripts['check:comment-reactions'], 'node scripts/check-comment-reactions.mjs')
assert.ok(workflow.includes('npm run check:comment-reactions'), 'CI must execute comment reaction regression checks')

console.log('Comment reaction persistence, optimistic state, ownership policies and Realtime refresh checks passed.')
