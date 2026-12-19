import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261219093056_drop_redundant_live_rooms_select_policy.sql')
const hostPolicy = read('supabase/migrations/20261219033020_live_room_host_returning_select_policy.sql')

assert.match(migration, /drop policy if exists "hosts can read their own live rooms" on public\.live_rooms/i)
assert.doesNotMatch(migration, /drop policy .*live rooms are visible to their audience and members/i)
assert.doesNotMatch(migration, /drop table|truncate|delete from|alter table/i)
assert.match(hostPolicy, /create policy "hosts can read their own live rooms"/i)
assert.match(hostPolicy, /using \(host_id = \(select auth\.uid\(\)\)\)/i)

console.log('Verified the redundant live-room host SELECT policy is removed without deleting the audience/member policy or changing table data.')
