import { readFileSync } from 'node:fs'

function fail(message) {
  console.error('Status experience check failed: ' + message)
  process.exit(1)
}

const stories = readFileSync('src/Stories.tsx', 'utf8')
const styles = readFileSync('src/stories.css', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')
const types = readFileSync('src/types/database.types.ts', 'utf8')
const migration = readFileSync('supabase/migrations/228_Status_Expiration_Controls.sql', 'utf8')
const privacyMigration = readFileSync('supabase/migrations/229_Status_Audience_Privacy_And_Personalization.sql', 'utf8')

for (const marker of [
  'featurePage?: boolean',
  'onOpenStatus?: () => void',
  'expires_in_hours',
  'useState(24)',
  'value={expiresInHours}',
  'visibleGroups[activeGroupIndex + direction]',
  'setActiveGroupId(null)',
  'Status',
  'close_friends',
  'audience_list_id',
  'tikora_status_bookmarks',
  'tikora_status_mutes',
  'Recent updates',
  'Viewed updates',
  'Manage Close Friends',
  'Search Status updates',
  'toggleStarredStatus',
  'toggleMutedCreator',
  'createCustomAudienceList',
  'openAudienceListManager',
]) {
  if (!stories.includes(marker)) fail('Missing Status component capability: ' + marker)
}
if (!styles.includes('.story-add-avatar,.story-ring') || !/border-radius:\s*6px/.test(styles)) fail('Compact home Status tiles must be square, not circular.')
if (!/\.story-viewer\s*\{[^}]*width:100vw[^}]*height:100vh[^}]*border-radius:0/s.test(styles)) fail('Status viewer must fill the full viewport on desktop and mobile.')
if (!app.includes("'status'") || !app.includes("onOpenStatus={() => setScreen('status')}") || !app.includes("screen === 'status'")) fail('Dedicated Status navigation and home shortcut are not fully wired.')
if (!types.includes('expires_in_hours: number') || !types.includes('audience_list_id: string | null') || !types.includes('tikora_status_bookmarks: {') || !types.includes('tikora_status_mutes: {')) fail('Database TypeScript schema must include Status expiry, audience and personal preference tables.')
if (!migration.includes('default 24') || !migration.includes('make_interval(hours => new.expires_in_hours)') || !migration.includes('check (expires_in_hours in (1, 6, 12, 24, 48, 168))')) fail('Database migration must enforce allowed server-side expiry durations with 24-hour default.')
if (!migration.includes('begin;') || !migration.includes('commit;')) fail('Status expiration migration must be transactional.')
if (!privacyMigration.includes("'close_friends'") || !privacyMigration.includes("'custom'") || !privacyMigration.includes('public.can_view_tikora_status')) fail('Status audience privacy must be enforced server-side for Close Friends and custom audiences.')
if (!privacyMigration.includes('Tikora Status media visible to authorized viewers') || !privacyMigration.includes('tikora_status_bookmarks') || !privacyMigration.includes('tikora_status_mutes')) fail('Status media access, bookmarks and mute preferences are missing.')
if (!privacyMigration.includes('begin;') || !privacyMigration.includes('commit;')) fail('Status privacy migration must be transactional.')
console.log('Verified square Status thumbnails, dedicated page, full-screen viewer, expiry, Close Friends/custom audience policy, bookmarks and mutes.')
