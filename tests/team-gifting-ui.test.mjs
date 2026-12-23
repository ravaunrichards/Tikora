import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')

test('LIVE gift tray exposes bounded multi-recipient selection', () => {
  assert.match(app, /Team gift · optional \(2–10\)/)
  assert.match(app, /<select multiple value=\{giftTeamRecipientIds\}/)
  assert.match(app, /selected\.length > 10/)
})

test('LIVE team gifts call the atomic RPC with all selected recipients', () => {
  assert.match(app, /supabase\.rpc\('send_team_gift'/)
  assert.match(app, /p_recipient_ids: teamRecipients/)
  assert.match(app, /p_idempotency_key: teamGiftRequestRef\.current\.key/)
})

test('team gift retries reuse the key for an unchanged payload and clear it after success', () => {
  assert.match(app, /teamGiftRequestRef\.current\.fingerprint !== fingerprint/)
  assert.match(app, /teamGiftRequestRef\.current = \{ fingerprint, key: globalThis\.crypto\.randomUUID\(\) \}/)
  assert.match(app, /if \(isTeamGift\) teamGiftRequestRef\.current = null/)
})
