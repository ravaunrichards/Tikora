import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const core=await readFile(new URL('../supabase/migrations/246_Nightstream_Core.sql',import.meta.url),'utf8')
const media=await readFile(new URL('../supabase/migrations/247_Nightstream_Private_Media.sql',import.meta.url),'utf8')
const ageEvents=await readFile(new URL('../supabase/migrations/248_Nightstream_Age_Assurance_Provider_Events.sql',import.meta.url),'utf8')
const follows=await readFile(new URL('../supabase/migrations/249_Nightstream_Creator_Follows.sql',import.meta.url),'utf8')
const manifest=JSON.parse(await readFile(new URL('../supabase/migration-manifest.json',import.meta.url),'utf8'))
test('Nightstream uses the existing TIKORA super-admin identity without a duplicate admin table',()=>{
 assert.match(core,/public\.tikora_admins/)
 assert.match(core,/a\.role = 'super_admin'/)
 assert.doesNotMatch(core,/nightstream_admins/)
})
test('all Nightstream application and audit tables have RLS enabled',()=>{
 for(const name of ['nightstream_profiles','nightstream_creator_profiles','nightstream_media','nightstream_live_rooms','nightstream_live_participants','nightstream_chat_messages','nightstream_reports','nightstream_audit_events','nightstream_age_assurance']) {
  assert.match(core,new RegExp('alter table public\\.'+name+' enable row level security'))
 }
 assert.match(follows,/alter table public\.nightstream_follows enable row level security/)
})
test('member-created creator and media records cannot self-approve',()=>{
 assert.match(core,/creator_status='pending' and approved_at is null/)
 assert.match(core,/moderation_state='pending'/)
 assert.match(core,/status='open'/)
})
test('moderation and participant privileges are column-scoped',()=>{
 assert.match(core,/grant update \(category,intro\) on public\.nightstream_creator_profiles/)
 assert.match(core,/grant update \(title,description,audience\) on public\.nightstream_media/)
 assert.match(core,/grant update \(state\) on public\.nightstream_live_participants/)
 assert.doesNotMatch(core,/grant select,insert,update on public\.nightstream_profiles,public\.nightstream_creator_profiles/)
})
test('participant read policy avoids recursive self-table RLS',()=>{
 assert.match(core,/select 1 from public\.nightstream_live_rooms host_room/)
 assert.doesNotMatch(core,/select 1 from public\.nightstream_live_participants mine/)
})
test('room lifecycle remains service-role controlled',()=>{
 assert.match(core,/Room lifecycle transitions are service-role only/);assert.match(core,/nightstream_one_active_room_per_host_idx/);assert.match(core,/alter publication supabase_realtime add table public\.nightstream_chat_messages/)
 assert.match(core,/grant select,insert on public\.nightstream_live_rooms to authenticated/)
})
test('Nightstream media storage is private and gated by age eligibility',()=>{
 assert.match(media,/values \('nightstream-media','nightstream-media',false/)
 assert.match(media,/public\.nightstream_has_access\(\)/)
 assert.match(media,/storage\.foldername\(name\)/)
})
test('canonical migration manifest sequences 246 through 249 after existing history',()=>{
 assert.equal(manifest.entries.at(-4).sequence,246)
 assert.equal(manifest.entries.at(-4).file,'246_Nightstream_Core.sql')
 assert.equal(manifest.entries.at(-3).sequence,247)
 assert.equal(manifest.entries.at(-3).file,'247_Nightstream_Private_Media.sql')
 assert.equal(manifest.entries.at(-2).sequence,248)
 assert.equal(manifest.entries.at(-2).file,'248_Nightstream_Age_Assurance_Provider_Events.sql')
 assert.equal(manifest.entries.at(-1).sequence,249)
 assert.equal(manifest.entries.at(-1).file,'249_Nightstream_Creator_Follows.sql')
 assert.ok(manifest.entries.at(-4).version<manifest.entries.at(-3).version)
 assert.ok(manifest.entries.at(-3).version<manifest.entries.at(-2).version)
 assert.ok(manifest.entries.at(-2).version<manifest.entries.at(-1).version)
 assert.match(ageEvents,/provider_event_sequence integer not null default 0/)
 assert.match(follows,/public\.nightstream_has_access\(\)/)
 assert.match(follows,/creator_status = 'approved'/)
})

test('Nightstream profiles default to private visibility in the database',()=>{assert.match(core,/visibility text not null default 'private'/)})
