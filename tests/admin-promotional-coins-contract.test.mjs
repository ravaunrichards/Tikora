import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const ui = await read('src/AdminPromotionalGifts.tsx')
const campaign = await read('supabase/migrations/20261221100750_130_admin_promotional_coins_to_all_users.sql')
const snapshot = await read('supabase/migrations/20261221100848_131_admin_promotional_coin_campaign_recipient_snapshot.sql')

test('admin promotional gifting is gated to the official super-admin account', () => {
  for (const sql of [campaign, snapshot]) {
    assert.match(sql, /perform public\.require_tikora_admin\(\)/)
    assert.match(sql, /v_role <> 'super_admin' or v_username <> 'tikora\.administrator'/)
    assert.match(sql, /set search_path = ''/)
    assert.match(sql, /set row_security = 'off'/)
    assert.match(sql, /revoke all on function public\.admin_send_promotional_coins_to_all/)
    assert.match(sql, /grant execute on function public\.admin_send_promotional_coins_to_all\(uuid,bigint,text\) to authenticated/)
  }
})

test('platform-wide campaigns exclude inactive users and use only the promotional reserve', () => {
  assert.match(campaign, /coalesce\(l\.status,'active'\)='active'/)
  assert.match(campaign, /public\.is_tikora_account_active\(p\.id\)/)
  assert.match(campaign, /p\.id <> v_sender_id/)
  assert.match(campaign, /promotional_coins=promotional_coins-v_total/)
  assert.match(campaign, /Insufficient promotional reserve/)
  assert.match(campaign, /promotional_campaign_spend/)
  assert.match(campaign, /promotional_credit/)
})

test('campaign retries are idempotent and recipient membership is snapshotted', () => {
  assert.match(campaign, /on conflict \(id\) do nothing/)
  assert.match(campaign, /already_processed/)
  assert.match(snapshot, /admin_promotional_coin_campaign_recipients/)
  assert.match(snapshot, /primary key \(campaign_id, recipient_id\)/)
  assert.match(snapshot, /where r\.campaign_id=p_campaign_id/)
  assert.match(snapshot, /md5\(p_campaign_id::text\|\|':'\|\|r\.recipient_id::text\)::uuid/)
})

test('admin screen exposes filters, selection, reserve controls and campaign confirmation', () => {
  assert.match(ui, /admin_count_active_promotional_coin_recipients/)
  assert.match(ui, /admin_send_promotional_coins_to_all/)
  assert.match(ui, /admin_refill_promotional_coin_reserve/)
  assert.match(ui, /admin_send_direct_gift/)
  assert.match(ui, /recipientSearch/)
  assert.match(ui, /giftCategory/)
  assert.match(ui, /window\.confirm/)
  assert.match(ui, /wallet\.promotional_coins >= total/)
  assert.match(ui, /activeUserCount \* bulkCoins/)
})
