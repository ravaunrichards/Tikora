import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/209_Tikora_Calendar_And_Shared_Calendars.sql')
const manifest = JSON.parse(read('supabase/migration-manifest.json'))
const component = read('src/CalendarCenter.tsx')
const app = read('src/App.tsx')
const types = read('src/types/database.types.ts')

const entry = manifest.entries.find((item) => item.file === '209_Tikora_Calendar_And_Shared_Calendars.sql')
const readCalendarHelper = migration.slice(
  migration.indexOf('create or replace function public.can_read_tikora_calendar('),
  migration.indexOf('revoke all on function public.can_read_tikora_calendar'),
)
const readEventHelper = migration.slice(
  migration.indexOf('create or replace function public.can_read_tikora_calendar_event('),
  migration.indexOf('revoke all on function public.can_read_tikora_calendar_event'),
)
const checks = [
  ['calendar, membership and event tables are present', /create table if not exists public\.tikora_calendars/.test(migration) && /create table if not exists public\.tikora_calendar_members/.test(migration) && /create table if not exists public\.tikora_calendar_events/.test(migration)],
  ['all calendar tables enforce row-level security', /alter table public\.tikora_calendars enable row level security/.test(migration) && /alter table public\.tikora_calendar_members enable row level security/.test(migration) && /alter table public\.tikora_calendar_events enable row level security/.test(migration)],
  ['calendar membership writes are RPC-only', /revoke all on table public\.tikora_calendar_members from public, anon, authenticated/.test(migration) && /invite_tikora_calendar_member/.test(migration) && /respond_tikora_calendar_invitation/.test(migration)],
  ['new calendars and events default to private visibility', /sharing_mode text not null default 'private'/.test(migration) && /visibility text not null default 'private'/.test(migration)],
  ['calendar reads are limited to owners and recorded invitees or members', /c\.owner_id = auth\.uid\(\)/.test(readCalendarHelper) && /m\.user_id = auth\.uid\(\)/.test(readCalendarHelper) && /m\.status in \('invited', 'accepted'\)/.test(readCalendarHelper)],
  ['shared events require accepted membership and removed members lose access to all shared-calendar events', /p_created_by = auth\.uid\(\)/.test(readEventHelper) && /c\.owner_id = auth\.uid\(\)/.test(readEventHelper) && /p_visibility = 'calendar_members'/.test(readEventHelper) && /m\.status = 'accepted'/.test(readEventHelper) && /where m\.calendar_id = c\.id/.test(readEventHelper)],
  ['event insert and update require owner/editor permission', /public\.can_manage_tikora_calendar\(calendar_id\)/.test(migration) && /created_by = \(select auth\.uid\(\)\)/.test(migration)],
  ['sharing invitations are owner-only and reject blocked accounts', /Only the calendar owner can invite members/.test(migration) && /public\.is_tikora_user_blocked\(p_user_id\)/.test(migration)],
  ['sending an invitation marks the calendar as shared', /set sharing_mode = 'shared', updated_at = now\(\)/.test(migration)],
  ['calendar invitation acceptance rechecks block state', /public\.is_tikora_user_blocked\(v_invited_by\)/.test(migration) && /This calendar invitation is no longer available/.test(migration)],
  ['calendar owners can remove invited or accepted members through a protected RPC', /remove_tikora_calendar_member/.test(migration) && /Only the calendar owner can remove members/.test(migration) && /status = 'removed'/.test(migration)],
  ['calendar invitations create private Activity Center notifications', /create_tikora_calendar_invitation_notification/.test(migration) && /calendar_invitation/.test(migration) && /user_notifications/.test(migration)],
  ['calendar, membership and event tables are included in Realtime', /tablename = 'tikora_calendars'/.test(migration) && /tablename = 'tikora_calendar_members'/.test(migration) && /tablename = 'tikora_calendar_events'/.test(migration)],
  ['calendar is registered and reachable from More and Personal Tools', /'calendar'/.test(app.slice(app.indexOf('type Screen ='), app.indexOf('type Screen =') + 1400)) && /screen === 'calendar' && <CalendarCenter/.test(app) && /label: 'Calendar'/.test(app) && /Tikora Calendar/.test(app)],
  ['calendar supports month, week, day and agenda views', /'month', 'week', 'day', 'agenda'/.test(component) && /calendar-month-grid/.test(component) && /calendar-agenda-list/.test(component)],
  ['calendar event editor includes title, date range, location, category and all-day controls', /title: eventDraft\.title\.trim\(\)/.test(component) && /starts_at: startsAt\.toISOString\(\)/.test(component) && /ends_at: endsAt\.toISOString\(\)/.test(component) && /is_all_day/.test(component) && /location: eventDraft\.location/.test(component) && /category: eventDraft\.category/.test(component)],
  ['calendar stores time-zone names and converts wall time using the selected zone', /dateTimeInputInZone/.test(component) && /dateTimeInputToUtc/.test(component) && /timeZone/.test(component) && /timezone_name: selectedCalendar\.timezone_name/.test(component)],
  ['calendar stores recurring schedules and expands occurrences into view dates', /recurrence_frequency/.test(component) && /addRecurrence\(/.test(component) && /expandEvents\(/.test(component)],
  ['calendar stores reminder preferences without claiming background push delivery', /reminder_minutes: \[eventDraft\.reminder_minutes\]/.test(component) && /Background push delivery/.test(component)],
  ['calendar supports ICS export', /text\/calendar/.test(component) && /download = selectedCalendar\.name/.test(component) && /BEGIN:VCALENDAR/.test(component)],
  ['shared calendar event visibility is explicit and private by default', /visibility: eventDraft\.visibility/.test(component) && /Private — only you and calendar owner/.test(component) && /Calendar members/.test(component)],
  ['calendar owner can manage shared member permissions and revoke access', /remove_tikora_calendar_member/.test(component) && /removeCalendarMember/.test(component) && /Members and invitations/.test(component)],
  ['read-only calendar members cannot edit events from the interface', /const canEdit =/.test(component) && /disabled=\{!canEdit\}/.test(component) && /canEdit\) openEditEvent/.test(component)],
  ['generated Supabase types include all calendar tables and invite RPCs', /tikora_calendars: \{/.test(types) && /tikora_calendar_members: \{/.test(types) && /tikora_calendar_events: \{/.test(types) && /invite_tikora_calendar_member: \{/.test(types) && /respond_tikora_calendar_invitation: \{/.test(types)],
  ['calendar and Modes & Routines migrations remain registered after later append-only migrations', entry?.sequence === 209 && manifest.entries.find((item) => item.file === '210_Tikora_Modes_And_Routines.sql')?.sequence === 210 && manifest.entries.length >= 210 && manifest.entries.at(-1)?.sequence === manifest.entries.length],
  ['calendar refresh ignores stale overlapping responses', component.includes('const refreshRequestRef = useRef(0)') && component.includes('requestId !== refreshRequestRef.current')],
  ['calendar refresh is stable across selected-calendar changes', component.includes('}, [db, userId])') && component.includes('const userId = session?.user.id ?? null')],
  ['calendar realtime subscription is stable for the signed-in user', component.includes('}, [db, refresh, userId])') && component.includes("db.channel('tikora-calendar-' + userId)")],
  ['calendar grid and month/week/day/agenda controls render even when no saved calendars exist', component.includes("calendars.length === 0 && <section") && component.includes('calendar-month-grid') && component.includes('calendar-agenda-list') && !component.includes('calendars.length === 0 ? (loading ?')],
  ['loading and empty states explain the status without replacing the calendar grid', component.includes('Your month view is available below') && component.includes('Your month view is ready.') && component.includes('calendar-first-state')],
  ['calendar provides an explicit refresh path for saved calendars', component.includes('onClick={() => void refresh()}') && component.includes('Refresh calendars') && component.includes('aria-label="Refresh calendar data"')],
  ['event creation controls stay disabled until a private or shared calendar is available', component.includes('disabled={!selectedCalendar}') && component.includes('disabled={calendars.length === 0}')],
  ['invalid persisted time zones and event date rows cannot crash calendar rendering', component.includes('const normalizeTimeZone =') && component.includes('duration <= 0') && component.includes("return 'Invalid date'")],
]

let failed = false
for (const [label, passed] of checks) {
  console.log((passed ? 'PASS ' : 'FAIL ') + label)
  if (!passed) failed = true
}
if (failed) process.exit(1)
console.log('Verified ' + checks.length + ' Tikora Calendar schema, privacy and integration checks.')
