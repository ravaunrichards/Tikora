import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const mainAdmin = readFileSync(new URL('../src/AdminCentre.tsx', import.meta.url), 'utf8')
const sharedAdmin = readFileSync(new URL('../administrator-portal/src/UnifiedAdminPortal.tsx', import.meta.url), 'utf8')
const standaloneEntry = readFileSync(new URL('../administrator-portal/src/App.tsx', import.meta.url), 'utf8')

// Both production entry points must render the same shared administrator application.
assert.match(mainAdmin, /import UnifiedAdminPortal from '\.\.\/administrator-portal\/src\/UnifiedAdminPortal'/)
assert.match(mainAdmin, /session\?\.user\.id === TIKORA_OWNER_ID\) return <UnifiedAdminPortal embedded profileAvatarUrl=\{profileAvatarUrl\} onBackToTikora=\{onBackToTikora\} \/>/)
assert.match(mainAdmin, /profileAvatarUrl\?: string/)
assert.match(mainAdmin, /onBackToTikora\?: \(\) => void/)
assert.match(standaloneEntry, /import UnifiedAdminPortal from '\.\/UnifiedAdminPortal'/)
assert.match(standaloneEntry, /return <UnifiedAdminPortal \/>/)

// Preserve the existing authenticated, Supabase-backed administration features.
assert.match(sharedAdmin, /admin_portal_access_context/)
assert.match(sharedAdmin, /admin_list_phase8_applications/)
assert.match(sharedAdmin, /admin_list_live_pro_accounts/)
assert.match(sharedAdmin, /admin_portal_list_appeals/)
assert.match(sharedAdmin, /postgres_changes/)
assert.match(sharedAdmin, /setInterval\(\(\)=>\{if\(document\.visibilityState==='visible'\)void loadAll\(\)\},15000\)/)

// Keep the owner gate and separate Verification / LIVE PRO navigation entries.
assert.match(sharedAdmin, /const OWNER_ID=/)
assert.match(sharedAdmin, /const OWNER_EMAIL=/)
assert.match(sharedAdmin, /\['verification','Verification'/)
assert.match(sharedAdmin, /\['livepro','LIVE PRO'/)
assert.match(mainAdmin, /TIKORA_OWNER_ID/)
assert.match(mainAdmin, /if \(!role\).*Admin Centre restricted/s)

console.log('Unified TIKORA Admin Centre mirror checks passed.')
