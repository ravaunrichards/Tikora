import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')

test('Gift Animation Studio uses the existing protected gift asset RPC', () => {
  const studio = read('src/GiftAnimationStudio.tsx')
  const admin = read('src/AdminCentre.tsx')
  const baseMigration = read('supabase/migrations/20261221004819_110_Wallet_Gift_Financial_Integrity.sql')
  const migration = read('supabase/migrations/20261223173000_170_Gift_Animation_Assets.sql')

  assert.match(studio, /admin_save_gift_asset/)
  assert.match(studio, /validHttps/)
  assert.match(studio, /JSON\.parse/)
  assert.match(studio, /p_animation_config/)
  assert.match(studio, /p_status/)
  assert.match(studio, /gift_assets/)
  assert.match(studio, /<LiveGiftEffect/)
  assert.match(studio, /LIVE renderer preview/)
  assert.match(admin, /GiftAnimationStudio/)
  assert.match(admin, /gift-studio/)
  assert.match(baseMigration, /create table if not exists public\.gift_assets/)
  assert.match(baseMigration, /admins can inspect gift studio assets/)
  assert.match(migration, /public\.require_tikora_admin/)
  assert.match(migration, /wallet_financial_audit/)
  assert.match(migration, /updated_by/)
  assert.match(migration, /grant execute on function public\.admin_save_gift_asset/)
})

test('wallet transaction ledger reads only the signed-in user’s rows', () => {
  const wallet = read('src/WalletTopUp.tsx')
  assert.match(wallet, /from\('wallet_transactions'\)/)
  assert.match(wallet, /\.eq\('user_id', session\.user\.id\)/)
  assert.match(wallet, /Wallet transaction ledger/)
  assert.match(wallet, /\.limit\(25\)/)
})
