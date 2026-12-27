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

for (const marker of [
  'featurePage?: boolean',
  'onOpenStatus?: () => void',
  'expires_in_hours',
  'useState(24)',
  'value={expiresInHours}',
  'groups[activeGroupIndex + direction]',
  'setActiveGroupId(null)',
  'Status',
]) {
  if (!stories.includes(marker)) fail('Missing Status component capability: ' + marker)
}
if (!styles.includes('.story-add-avatar,.story-ring') || !/border-radius:\s*6px/.test(styles)) fail('Compact home Status tiles must be square, not circular.')
if (!/\.story-viewer\s*\{[^}]*width:100vw[^}]*height:100vh[^}]*border-radius:0/s.test(styles)) fail('Status viewer must fill the full viewport on desktop and mobile.')
if (!app.includes("'status'") || !app.includes("onOpenStatus={() => setScreen('status')}") || !app.includes("screen === 'status'")) fail('Dedicated Status navigation and home shortcut are not fully wired.')
if (!types.includes('expires_in_hours: number')) fail('Database TypeScript schema must include Status expiry duration.')
if (!migration.includes('default 24') || !migration.includes('make_interval(hours => new.expires_in_hours)') || !migration.includes('check (expires_in_hours in (1, 6, 12, 24, 48, 168))')) fail('Database migration must enforce allowed server-side expiry durations with 24-hour default.')
if (!migration.includes('begin;') || !migration.includes('commit;')) fail('Status expiration migration must be transactional.')
console.log('Verified square Status thumbnails, dedicated page, full-screen viewer, creator sequence and constrained server-side expiry choices.')
