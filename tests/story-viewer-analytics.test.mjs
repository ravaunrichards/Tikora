import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const component = await readFile(new URL('../src/Stories.tsx', import.meta.url), 'utf8')
const migration = await readFile(new URL('../supabase/migrations/20261216050821_009_creator_stories.sql', import.meta.url), 'utf8')

test('Story viewer analytics are shown only to the owner of the active story', () => {
  assert.ok(component.includes("activeStory.creator_id !== userId) return"))
  assert.ok(component.includes("activeStory.creator_id === userId && <aside className=\"story-viewers-panel\""))
  assert.ok(component.includes("activeStory.creator_id === userId && <>"))
})

test('Story owner viewer list reads the story view ledger through the existing owner RLS policy', () => {
  assert.ok(component.includes(".from('story_views')"))
  assert.ok(component.includes(".select('viewer_id, viewed_at', { count: 'exact' })"))
  assert.ok(component.includes('const storyId = activeStory.id'))
  assert.ok(component.includes(".eq('story_id', storyId)"))
  assert.ok(component.includes(".order('viewed_at', { ascending: false })"))
  assert.ok(component.includes(".limit(100)"))
  assert.ok(component.includes(".from('profiles')"))
  assert.ok(component.includes("onClick={() => void loadActiveStoryViewers()}"))
  assert.ok(migration.includes('viewers see their own views and creators see views of their stories'))
  assert.ok(migration.includes('s.creator_id = auth.uid()'))
})

test('Story viewer requests cannot apply stale results after switching stories', () => {
  assert.ok(component.includes('const storyViewerRequestRef = useRef(0)'))
  assert.ok(component.includes('storyViewerRequestRef.current += 1'))
  assert.ok(component.includes('const requestId = ++storyViewerRequestRef.current'))
  assert.ok(component.includes('if (requestId !== storyViewerRequestRef.current) return'))
  assert.ok(component.includes('if (requestId === storyViewerRequestRef.current) setStoryViewersLoading(false)'))
})

test('Story analytics caps the visible viewer rows and labels the truncated list', () => {
  assert.ok(component.includes('.limit(100)'))
  assert.ok(component.includes('Showing the newest {storyViewers.length} of {storyViewerCount.toLocaleString()} views.'))
})

test('Story viewer panel exposes loading, empty and error states and never displays other creators views', () => {
  assert.ok(component.includes('storyViewersLoading && <p>Loading viewers…</p>'))
  assert.ok(component.includes('No views yet. Viewers will appear here after they open your story.'))
  assert.ok(component.includes('{storyViewersError && <p className="story-viewers-error">'))
  assert.ok(component.includes('storyViewers.map((viewer)'))
  assert.ok(component.includes('Story viewers · {storyViewerCount ?? storyViewers.length}'))
  assert.ok(component.includes("setStoryViewersOpen(false)"))
})
