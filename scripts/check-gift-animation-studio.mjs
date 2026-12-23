import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(resolve(root, path), 'utf8')
const studio = read('src/GiftAnimationStudio.tsx')
const admin = read('src/AdminCentre.tsx')
const migration = read('supabase/migrations/20261216050914_011_live_gifting_ledger.sql')

assert.match(studio, /admin_save_gift_asset/)
assert.match(studio, /validHttps/)
assert.match(studio, /JSON\.parse/)
assert.match(studio, /p_animation_config/)
assert.match(studio, /p_status/)
assert.match(studio, /gift_assets/)
assert.match(admin, /GiftAnimationStudio/)
assert.match(admin, /gift-studio/)
assert.match(migration, /gift_assets/)
console.log('Gift Animation Studio checks passed.')
