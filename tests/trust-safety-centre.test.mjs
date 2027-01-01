import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const trustSafetyPath = new URL('../administrator-portal/src/TrustSafetyCentre.tsx', import.meta.url)
const portalPath = new URL('../administrator-portal/src/UnifiedAdminPortal.tsx', import.meta.url)
const auditPath = new URL('../docs/TRUST_AND_SAFETY_AUDIT.md', import.meta.url)
const compliancePath = new URL('../docs/PLAY_STORE_AND_JAMAICA_COMPLIANCE.md', import.meta.url)

test('owner Trust & Safety Centre is integrated into the Members & Trust navigation', async () => {
  const portal = await readFile(portalPath, 'utf8')
  assert.match(portal, /import \{ TrustSafetyCentre \} from '\.\/modules\/safety'/)
  const safetyModule = await readFile(new URL('../administrator-portal/src/modules/safety/index.ts', import.meta.url), 'utf8')
  assert.ok(safetyModule.includes("export { default as TrustSafetyCentre } from '../../TrustSafetyCentre'"))
  assert.match(portal, /\['trust-safety','Trust & Safety'/)
  assert.match(portal, /items:\['accounts','verification','livepro','appeals','trust-safety'\]/)
  assert.match(portal, /tab==='trust-safety'&&<TrustSafetyCentre/)
})

test('Trust & Safety Centre uses existing audited moderation operations', async () => {
  const source = await readFile(trustSafetyPath, 'utf8')
  assert.match(source, /rpc\('admin_list_reports'\)/)
  assert.match(source, /rpc\('admin_update_report'/)
  assert.match(source, /rpc\('admin_set_account_status'/)
  assert.match(source, /wallet_financial_cases/)
  assert.match(source, /read-only/)
  assert.doesNotMatch(source, /admin_update_wallet_financial_case/)
})

test('Trust & Safety documentation records external release gates honestly', async () => {
  const audit = await readFile(auditPath, 'utf8')
  const compliance = await readFile(compliancePath, 'utf8')
  assert.match(audit, /Trust & Safety UI has passed repository CI/)
  assert.match(audit, /Administrator static site is deployed/)
  assert.match(audit, /not been tested with an owner session/)
  assert.match(audit, /SUPABASE_DB_POOLER_URL/)
  assert.match(compliance, /Google Play submission is not certified ready/)
  assert.match(compliance, /Legal approval is an external dependency/)
})
