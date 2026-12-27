import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/207_Tikora_Contacts_Address_Book.sql')
const manifest = JSON.parse(read('supabase/migration-manifest.json'))
const component = read('src/ContactsCenter.tsx')
const phone = read('src/PhoneCenter.tsx')
const app = read('src/App.tsx')
const types = read('src/types/database.types.ts')

const entry = manifest.entries.find((item) => item.file === '207_Tikora_Contacts_Address_Book.sql')
const checks = [
  ['contacts, groups and group membership tables exist', /create table if not exists public\.tikora_contacts/.test(migration) && /create table if not exists public\.tikora_contact_groups/.test(migration) && /create table if not exists public\.tikora_contact_group_members/.test(migration)],
  ['all contact tables enforce row-level security', /alter table public\.tikora_contacts enable row level security/.test(migration) && /alter table public\.tikora_contact_groups enable row level security/.test(migration) && /alter table public\.tikora_contact_group_members enable row level security/.test(migration)],
  ['contact rows are private to their owner', /using \(owner_id = \(select auth\.uid\(\)\)\)/.test(migration) && /with check \(owner_id = \(select auth\.uid\(\)\)\)/.test(migration) && /No device address book is imported/.test(migration)],
  ['phone and email duplicate keys are normalized and unique per owner', /normalized_phone text generated always/.test(migration) && /normalized_email text generated always/.test(migration) && /tikora_contacts_owner_phone_unique/.test(migration) && /tikora_contacts_owner_email_unique/.test(migration)],
  ['contact groups cannot cross account boundaries', /foreign key \(owner_id, group_id\)[\s\S]*?foreign key \(owner_id, contact_id\)/.test(migration)],
  ['contact rows support private field visibility and preferred SIM', /field_visibility jsonb not null default/.test(migration) && /preferred_sim text not null default 'default'/.test(migration)],
  ['contacts are available as a registered TIKORA destination', /'contacts'/.test(app.slice(app.indexOf('type Screen ='), app.indexOf('type Screen =') + 1200)) && /screen === 'contacts'/.test(app) && /<ContactsCenter/.test(app)],
  ['Contacts is reachable from More and Personal Tools', /label: 'Contacts'/.test(app) && /Tikora Contacts/.test(app)],
  ['TIKORA Phone provides a dial pad and opens the device SIM dialer with tel links', /dialPad/.test(phone) && /href=\{dialable \? 'tel:' \+ tel/.test(phone) && /href=\{'tel:' \+ toTel/.test(phone)],
  ['TIKORA Phone keeps carrier SIM calls separate from Tikora internet calling', /SIM \/ Carrier/.test(phone) && /Tikora Voice & Video/.test(phone) && /Carrier Wi-Fi Calling/.test(phone)],
  ['Phone screen is registered and exposes the existing Recent Calls panel', /'phone'/.test(app.slice(app.indexOf('type Screen ='), app.indexOf('type Screen =') + 1300)) && /showControls=\{screen === 'inbox' \|\| screen === 'phone'\}/.test(app)],
  ['contact editor includes the requested personal and work fields', /display_name/.test(component) && /phone_number/.test(component) && /email/.test(component) && /company/.test(component) && /job_title/.test(component) && /addresses/.test(component) && /important_dates/.test(component) && /relationship/.test(component) && /website/.test(component) && /notes/.test(component)],
  ['contact manager includes groups, favorites, trash and restore', /'favorites'/.test(component) && /'groups'/.test(component) && /'trash'/.test(component) && /restoreContact/.test(component) && /permanentlyDelete/.test(component)],
  ['manual duplicate checks normalize phone numbers and emails', /normalizePhone/.test(component) && /normalizeEmail/.test(component) && /checkDuplicate/.test(component)],
  ['CSV import is user-initiated and skips existing duplicates', /accept="\.csv,text\/csv"/.test(component) && /importCsv/.test(component) && /duplicates or incomplete rows skipped/.test(component)],
  ['new contact fields default to private and visibility is saved per field', /display_name: 'private'/.test(component) && /field_visibility: form\.field_visibility/.test(component) && /visibilityOptions/.test(component)],
  ['generated Supabase types include all three contact tables', /tikora_contacts: \{/.test(types) && /tikora_contact_groups: \{/.test(types) && /tikora_contact_group_members: \{/.test(types)],
  ['migration 207 is registered sequentially with later phone migrations', entry?.sequence === 207 && manifest.entries.find((item) => item.file === '208_Tikora_Group_Calls.sql')?.sequence === 208 && manifest.entries.find((item) => item.file === '209_Tikora_Calendar_And_Shared_Calendars.sql')?.sequence === 209 && manifest.entries.find((item) => item.file === '210_Tikora_Modes_And_Routines.sql')?.sequence === 210 && manifest.entries.find((item) => item.file === '211_Recharge_History_Archiving_And_Admin_Controls.sql')?.sequence === 211 && manifest.entries.length >= 218 && manifest.entries.at(-1)?.sequence === manifest.entries.length],
]

let failed = false
for (const [label, passed] of checks) {
  console.log((passed ? 'PASS ' : 'FAIL ') + label)
  if (!passed) failed = true
}
if (failed) process.exit(1)
console.log('Verified ' + checks.length + ' Tikora Contacts integration checks.')
