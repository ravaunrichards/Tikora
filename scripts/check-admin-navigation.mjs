import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')
const portal = read('administrator-portal/src/UnifiedAdminPortal.tsx')
const portalStyles = read('administrator-portal/src/style.css')
const hostAdmin = read('src/AdminCentre.tsx')
const packageJson = JSON.parse(read('package.json'))
const workflow = read('.github/workflows/ci.yml')

const expected = [
  ['dashboard', ['overview', 'profile-views', 'system']],
  ['members', ['accounts', 'verification', 'livepro', 'appeals', 'trust-safety']],
  ['community', ['nightream', 'gifters', 'gifts']],
  ['payments', ['payharbor', 'merchants', 'finance', 'financial-leads', 'recharge']],
  ['administration', ['workforce', 'approvals', 'notifications', 'audit', 'hybrid']],
]

const navMatch = portal.match(/const nav=\[([\s\S]*?)\] as const/)
assert.ok(navMatch, 'Admin Centre destination registry must exist.')
const destinations = new Set(
  [...navMatch[1].matchAll(/\['([^']+)','([^']+)','([^']+)'\]/g)].map((match) => match[1]),
)
assert.equal(destinations.size, 21, 'All 21 Admin Centre destinations must remain registered.')

const categoriesMatch = portal.match(/const navCategories=\[([\s\S]*?)\] as const/)
assert.ok(categoriesMatch, 'Admin Centre category registry must exist.')
const categories = new Map(
  [...categoriesMatch[1].matchAll(/\{id:'([^']+)',label:'([^']+)',icon:'([^']+)',items:\[([^\]]+)\]\}/g)]
    .map((match) => [match[1], [...match[4].matchAll(/'([^']+)'/g)].map((item) => item[1])]),
)
assert.equal(categories.size, expected.length, 'All five Admin Centre categories must be registered.')
for (const [categoryId, itemIds] of expected) {
  assert.deepEqual(categories.get(categoryId), itemIds, 'Category ' + categoryId + ' must preserve its exact destinations and order.')
  for (const itemId of itemIds) {
    assert.ok(destinations.has(itemId), 'Category ' + categoryId + ' references missing destination ' + itemId + '.')
  }
}

assert.match(portal, /expandedCategory===category\.id&&<div className="admin-nav-category-items"/, 'Expanded categories must render their submenu content.')
assert.match(portal, /aria-expanded=\{expandedCategory===category\.id\}/, 'Category toggles must expose their expanded state accessibly.')
assert.match(portal, /setExpandedCategory\(current=>current===category\.id\?'':category\.id\)/, 'Category toggles must update the expanded category state.')
assert.match(portal, /const selectNavItem=.*setExpandedCategory\(categoryId\).*setTab\(itemId\)/, 'Selecting a destination must preserve category state and navigate to the destination.')
assert.match(portal, /nav\.find\(entry=>entry\[0\]===id\)/, 'Category destinations must resolve through the destination registry.')
assert.match(hostAdmin, /if \(session\?\.user\.id === TIKORA_OWNER_ID\) return <UnifiedAdminPortal embedded/, 'The platform owner must use the embedded shared Admin Centre portal.')

assert.match(portalStyles, /\.app-frame \.app-shell\.admin-portal-embedded > \.sidebar\s*\{[\s\S]*?overflow-y:\s*auto\s*!important/, 'Embedded desktop sidebar must be isolated from host sidebar styles and remain scrollable.')
assert.match(portalStyles, /\.app-frame \.app-shell\.admin-portal-embedded > \.sidebar \.admin-nav-category-items\s*\{[\s\S]*?display:\s*grid\s*!important/, 'Embedded category submenu containers must remain visible grid layouts.')
assert.match(portalStyles, /\.app-frame \.app-shell\.admin-portal-embedded > \.sidebar \.admin-nav-category-items > \.nav-item\s*\{[\s\S]*?display:\s*flex\s*!important/, 'Embedded destination buttons must remain visible flex rows.')
assert.match(portalStyles, /@media\s*\(max-width:\s*760px\)[\s\S]*?\.app-frame \.app-shell\.admin-portal-embedded\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s*!important/, 'Embedded mobile layout must switch to a single-column layout.')

assert.ok(packageJson.scripts['check:admin-navigation'], 'Admin navigation regression check must be registered as an npm script.')
assert.ok(packageJson.scripts.prebuild.includes('check-admin-navigation.mjs'), 'Admin navigation regression check must run before production builds.')
assert.ok(workflow.includes('npm run check:admin-navigation'), 'Admin navigation regression check must run in GitHub CI.')


assert.match(portalStyles, /\.app-shell \.sidebar > \.admin-nav-categories\s*\{[\s\S]*?overflow:\s*visible/, 'Expanded navigation must grow naturally instead of being clipped by a nested scroll viewport.')
assert.match(portalStyles, /\.app-shell \.sidebar \.admin-nav-category-items\s*\{[\s\S]*?max-height:\s*none/, 'Expanded submenu content must not be height-clamped.')
assert.match(portalStyles, /@media \(max-width: 760px\)[\s\S]*?\.app-shell\.admin-portal-embedded > \.sidebar[\s\S]*?max-height:\s*none !important[\s\S]*?overflow:\s*visible !important/, 'Mobile Admin Centre sidebar must expand to the full submenu height without an internal height cap.')
assert.match(portalStyles, /\.app-shell\.admin-portal-embedded > \.main-area\s*\{[\s\S]*?overflow:\s*visible !important/, 'Mobile main content must flow below expanded navigation rather than being covered.')


assert.match(portalStyles, /\.app-frame \.app-shell\.admin-portal-embedded > \.sidebar\s*\{[\s\S]*?max-height:\s*none !important[\s\S]*?overflow:\s*visible !important/, 'Embedded mobile sidebar must explicitly override the earlier 48vh max-height and nested scroll rule with matching selector specificity.')

console.log('Verified all five Admin Centre categories, all 20 destination mappings, accessible expansion state, owner embedding, and embedded desktop/mobile CSS isolation.')
