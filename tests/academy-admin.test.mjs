import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('Tikora Academy migration is sequential, manifested and non-destructive', () => {
  const manifest = JSON.parse(read('supabase/migration-manifest.json'))
  const entry = manifest.entries.find(item => item.sequence === 187)
  assert.ok(entry)
  assert.equal(entry.file, '187_Academy_Admin_And_Classrooms.sql')
  assert.match(entry.version, /^\d{14}$/)
  const sql = read('supabase/migrations/' + entry.file)
  assert.match(sql, /academy_platform_settings/)
  assert.match(sql, /academy_course_controls/)
  assert.match(sql, /academy_class_sessions/)
  assert.match(sql, /attendance_seconds/)
  assert.match(sql, /academy_user_preferences/)
  assert.match(sql, /academy_course_staff/)
  assert.match(sql, /admin_assign_academy_instructor_by_email/)
  assert.match(sql, /enable row level security/i)
  assert.match(sql, /public\.require_tikora_admin\(\)/)
  assert.doesNotMatch(sql, /\b(drop table|truncate table|delete from public\.(tikora_admins|profiles|live_rooms))\b/i)
})

test('Academy Admin Centre controls are registered and use protected RPCs', () => {
  const admin = read('src/AdminCentre.tsx')
  const component = read('src/AcademyAdmin.tsx')
  assert.match(admin, /id: 'academy', label: 'Tikora Academy'/)
  assert.match(admin, /tab === 'academy' && <AcademyAdmin/)
  assert.match(component, /admin_get_academy_control_state/)
  assert.match(component, /admin_update_academy_controls/)
  assert.match(component, /admin_upsert_academy_course_control/)
  assert.match(component, /admin_create_academy_class_session/)
  assert.match(component, /admin_cancel_academy_class_session/)
  assert.match(component, /admin_assign_academy_instructor_by_email/)
  assert.match(component, /attended_participants/)
})

test('Academy classroom service validates TIKORA identity and enrolment before issuing LiveKit tokens', () => {
  const handler = read('supabase/functions/academy-classroom/index.ts')
  assert.match(handler, /\.auth\.getUser\(\)/)
  assert.match(handler, /academy_course_enrollments/)
  assert.match(handler, /academy_class_sessions/)
  assert.match(handler, /getLiveKitProviderConfig\(\)/)
  assert.match(handler, /new AccessToken/)
  assert.match(handler, /canPublish: true/)
  assert.match(handler, /preferences-save/)
  assert.match(handler, /catalog-controls/)
  assert.match(handler, /action === 'status'/)
})

test('Academy feature has a registered premium icon and a first-class Settings destination', () => {
  const icons = read('src/TikoraIcon3D.tsx')
  const app = read('src/App.tsx')
  const academyHost = read('src/TikoraAcademyFeature.tsx')
  assert.match(icons, /name: 'academy', label: 'Tikora Academy'/)
  assert.match(icons, /academy: </)
  assert.match(app, /item\.id === 'more'[\s\S]*wallet-recharge-nav[\s\S]*setScreen\('settings'\)[\s\S]*Settings &amp; Privacy/)
  assert.match(app, /id: 'academy', icon: 'academy', label: 'Academy'/)
  assert.match(academyHost, /supabaseAnonKey:/)
  assert.match(academyHost, /maintenance/)
  assert.match(academyHost, /TIKORA_ACADEMY_SESSION/)
})
