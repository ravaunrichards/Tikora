import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const component = await readFile(new URL('../src/Stories.tsx', import.meta.url), 'utf8')
const migration = await readFile(new URL('../supabase/migrations/20261216050821_009_Creator_Stories.sql', import.meta.url), 'utf8')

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

test('Story viewer supports timed image progression, video end progression and keyboard navigation', async () => {
  assert.ok(component.includes("window.setTimeout(() => moveStory(1), 5000)"))
  assert.ok(component.includes("activeStory.media_type !== 'image'"))
  assert.ok(component.includes("onEnded={() => moveStory(1)}"))
  assert.ok(component.includes("event.key === 'ArrowRight'"))
  assert.ok(component.includes("event.key === 'ArrowLeft'"))
  assert.ok(component.includes("event.key === 'Escape'"))
  assert.ok(component.includes('autoFocus'))
  assert.ok(component.includes('if (storyViewersOpen) setStoryViewersOpen(false); else setActiveGroupId(null)'))
  assert.ok(component.includes("storyPaused || storyViewersOpen ? 'active paused' : 'active'"))
  assert.ok(component.includes("aria-label={storyPaused ? 'Resume story' : 'Pause story'}"))
  assert.ok(component.includes("setStoryPaused((value) => !value)"))
})

test('Story progress animation pauses on request and does not simulate video playback time', async () => {
  const styles = await readFile(new URL('../src/stories.css', import.meta.url), 'utf8')
  assert.ok(styles.includes('.story-viewer-progress span.active::after'))
  assert.ok(styles.includes('.story-viewer-progress span.active.paused::after{animation-play-state:paused}'))
  assert.ok(styles.includes('.story-viewer-progress span.active.video::after{animation:none;transform:scaleX(0)}'))
})
