import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(resolve(root, path), 'utf8')
const studio = read('src/GiftAnimationStudio.tsx')
const admin = read('src/AdminCentre.tsx')
const migration = read('supabase/migrations/20261223030000_gift_animation_assets.sql')

assert.match(studio, /admin_save_gift_asset/)
assert.match(studio, /validHttps/)
assert.match(studio, /JSON\\.parse/)
assert.match(studio, /p_animation_config/)
assert.match(studio, /p_status/)
assert.match(studio, /gift_assets/)
assert.match(admin, /GiftAnimationStudio/)
assert.match(admin, /gift-studio/)
assert.match(migration, /create table if not exists public\\.gift_assets/)
assert.match(migration, /public\\.require_tikora_admin/)
assert.match(migration, /tikora_admin_audit_log/)
assert.match(migration, /row level security/)
assert.match(migration, /grant execute on function public\\.admin_save_gift_asset/)
console.log('Gift Animation Studio schema and access checks passed.')
