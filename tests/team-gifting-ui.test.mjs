import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')

test('LIVE gift tray exposes bounded multi-recipient selection', () => {
  assert.match(app, /Team gift · optional \\(2–10\\)/)
  assert.match(app, /<select multiple value=\\{giftTeamRecipientIds\\}/)
  assert.match(app, /selected\\.length > 10/)
  assert.match(app, /giftTeamRecipientIds\\.length === 1/)
})

test('LIVE team gifts call the atomic RPC with all selected recipients', () => {
  assert.match(app, /supabase\\.rpc\\('send_team_gift'/)
  assert.match(app, /p_recipient_ids: teamRecipients/)
  assert.match(app, /p_idempotency_key: idempotencyKey/)
})

test('team gift retries reuse keys per exact payload and clear the successful request key', () => {
  assert.match(app, /teamGiftRequestKeysRef = useRef<Map<string, string>>/)
  assert.match(app, /teamGiftRequestKeysRef\\.current\\.get\\(fingerprint\\)/)
  assert.match(app, /teamGiftRequestKeysRef\\.current\\.set\\(fingerprint, idempotencyKey\\)/)
  assert.match(app, /teamGiftRequestKeysRef\\.current\\.delete\\(JSON\\.stringify\\(\\[activeRoom\\.id, teamRecipients, gift\\.id, quantity\\]\\)\\)/)
})
