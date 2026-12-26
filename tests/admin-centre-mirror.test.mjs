import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const mainAdmin = readFileSync(new URL('../src/AdminCentre.tsx', import.meta.url), 'utf8')
const sharedAdmin = readFileSync(new URL('../src/UnifiedAdminPortal.tsx', import.meta.url), 'utf8')
const standaloneEntry = readFileSync(new URL('../administrator-portal/src/App.tsx', import.meta.url), 'utf8')

test('Tikora Admin Centre and standalone Administrator portal use one shared interface', () => {
  assert.match(mainAdmin, /import UnifiedAdminPortal from '\.\/UnifiedAdminPortal'/)
  assert.match(mainAdmin, /session\?\.user\.id === TIKORA_OWNER_ID\) return <UnifiedAdminPortal \/>/)
  assert.match(standaloneEntry, /import UnifiedAdminPortal from '\.\.\/\.\.\/src\/UnifiedAdminPortal'/)
  assert.match(standaloneEntry, /return <UnifiedAdminPortal \/>/)
  assert.match(sharedAdmin, /admin_portal_access_context/)
  assert.match(sharedAdmin, /admin_list_phase8_applications/)
  assert.match(sharedAdmin, /admin_list_live_pro_accounts/)
  assert.match(sharedAdmin, /admin_portal_list_appeals/)
  assert.match(sharedAdmin, /postgres_changes/)
  assert.match(sharedAdmin, /setInterval\(\(\)=>\{if\(document\.visibilityState==='visible'\)void loadAll\(\)\},15000\)/)
})

test('standalone and embedded admin use the same role and owner authorization checks', () => {
  assert.match(sharedAdmin, /const OWNER_ID=/)
  assert.match(sharedAdmin, /const OWNER_EMAIL=/)
  assert.match(mainAdmin, /TIKORA_OWNER_ID/)
  assert.match(mainAdmin, /if \(!role\).*Admin Centre restricted/s)
})
