import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const hub = await readFile(new URL('../src/DiscoveryHub.tsx', import.meta.url), 'utf8')
const styles = await readFile(new URL('../src/discovery-hub.css', import.meta.url), 'utf8')

test('discovery feed hydrates the signed-in viewer engagement state in batches', () => {
  assert.match(hub, /async function hydrateViewerActions\(rows: FeedRow\[\], userId: string\)/)
  for (const table of ['post_likes', 'post_bookmarks', 'post_reposts']) {
    assert.ok(hub.includes(`from('${table}')`), 'Missing viewer state query for ' + table)
  }
  assert.match(hub, /viewer_liked: likedIds\.has/)
  assert.match(hub, /viewer_bookmarked: bookmarkedIds\.has/)
  assert.match(hub, /viewer_reposted: repostedIds\.has/)
})

test('For You, Following, Explore, Trending and search cards expose real post actions', () => {
  for (const label of ['Like', 'Save', 'Repost', 'Share', 'Comment']) assert.ok(hub.includes(label))
  assert.match(hub, /aria-pressed=\{Boolean\(post\.viewer_liked\)\}/)
  assert.match(hub, /onAction=\{toggleFeedPostAction\}/)
  assert.match(hub, /onShare=\{shareDiscoveryPost\}/)
  assert.match(hub, /onComment=\{addDiscoveryComment\}/)
})

test('post actions persist through Supabase and update the displayed feed state only after success', () => {
  for (const table of ['post_likes', 'post_bookmarks', 'post_reposts']) {
    assert.ok(hub.includes(`from('${table}')`), 'Missing persistence for ' + table)
  }
  assert.match(hub, /if \(result\.error\) \{ onNotify\(result\.error\.message\); return \}/)
  assert.match(hub, /setFeedRows\(apply\)/)
  assert.match(hub, /setSearchRows\(apply\)/)
})

test('comment publishing requires an authenticated session and validates the body', () => {
  assert.match(hub, /async function addDiscoveryComment\(postId: string, body: string\): Promise<boolean>/)
  assert.match(hub, /if \(!supabase \|\| !session\).*Sign in to comment/s)
  assert.match(hub, /text\.length > 2000/)
  assert.match(hub, /from\('comments'\)\.insert\(\{ post_id: postId, author_id: session\.user\.id, body: text \}\)/)
})

test('discovery engagement controls remain usable on narrow screens', () => {
  assert.ok(styles.includes('.discovery-post-actions'))
  assert.ok(styles.includes('.discovery-comment-form'))
  assert.match(styles, /@media\(max-width:480px\)[\s\S]*\.discovery-post-actions/)
})
