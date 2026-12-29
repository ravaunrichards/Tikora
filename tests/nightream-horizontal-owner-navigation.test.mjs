import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const member = readFileSync(new URL('../src/NightreamMemberWorkspace.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../src/nightream.css', import.meta.url), 'utf8')

test('Nightream navigation is a horizontal, scrollable word-based menu at every breakpoint', () => {
  assert.ok(styles.includes('/* Nightream navigation: readable horizontal words'))
  assert.ok(styles.includes('/* Keep every Nightream administration label horizontal as well.'))
  assert.match(styles, /flex-direction:\s*row/)
  assert.match(styles, /flex-wrap:\s*nowrap/)
  assert.match(styles, /overflow-x:\s*auto/)
  assert.match(styles, /writing-mode:\s*horizontal-tb/)
  assert.match(styles, /white-space:\s*nowrap/)
  assert.match(styles, /word-break:\s*keep-all/)
  assert.match(styles, /@media\(max-width:620px\)[\s\S]*\.nightream-member-sidebar nav/)
  assert.match(member, /<b>\{item\.label\}<\/b>/)
})

test('owner member-interface navigation does not display ordinary-member restriction badges', () => {
  assert.match(member, /item\.locked && !isAdmin/)
  assert.match(member, /isAdmin \? 'Owner view' : 'Restricted'/)
  assert.match(member, /Owner interface access/)
  assert.match(member, /Owner navigation · all sections visible/)
  assert.match(member, /nightream-owner-service-preview/)
  assert.match(member, /Operational integration status/)
  assert.match(member, /\&\& !isAdmin/)
  assert.match(member, /\&\& isAdmin/)
})

test('owner preview remains truthful and does not fabricate undeployed backend operations', () => {
  assert.match(member, /does not yet contain the production service API and data controls/)
  assert.match(member, /No member records, private media, live rooms, payments or moderation actions are fabricated or exposed/)
  assert.match(member, /secure backend integrations are implemented and deployed/)
})

test('ordinary-member safety messaging and restriction behavior remain intact', () => {
  assert.match(member, /Adult media and LIVE remain restricted/)
  assert.match(member, /Requires independent age assurance and operational safeguards/)
  assert.match(member, /SERVICE NOT ENABLED/)
  assert.match(member, /Current state: Restricted/)
})
