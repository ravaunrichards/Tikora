import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(resolve(root, path), 'utf8')
const studio = read('src/GiftAnimationStudio.tsx')
const wallet = read('src/WalletTopUp.tsx')
const admin = read('src/AdminCentre.tsx')
const baseMigration = read('supabase/migrations/20261221004819_110_wallet_gift_financial_integrity.sql')
const migration = read('supabase/migrations/20261223173000_170_gift_animation_assets.sql')

assert.match(studio, /admin_save_gift_asset/)
assert.match(studio, /validHttps/)
assert.match(studio, /JSON\.parse/)
assert.match(studio, /p_animation_config/)
assert.match(studio, /p_status/)
assert.match(studio, /gift_assets/)
assert.match(admin, /GiftAnimationStudio/)
assert.match(admin, /gift-studio/)
assert.match(baseMigration, /create table if not exists public\.gift_assets/)
assert.match(baseMigration, /admins can inspect gift studio assets/)
assert.match(migration, /public\.require_tikora_admin/)
assert.match(migration, /wallet_financial_audit/)
assert.match(migration, /updated_by/)
assert.match(migration, /grant execute on function public\.admin_save_gift_asset/)
assert.match(wallet, /from\('wallet_transactions'\)/)
assert.match(wallet, /\.eq\('user_id', session\.user\.id\)/)
assert.match(wallet, /Wallet transaction ledger/)
assert.match(wallet, /\.limit\(25\)/)
console.log('Gift Animation Studio schema and access checks passed.')
