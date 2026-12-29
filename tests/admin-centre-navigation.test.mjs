import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import test from 'node:test'

const portal = readFileSync(new URL('../administrator-portal/src/UnifiedAdminPortal.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../administrator-portal/src/style.css', import.meta.url), 'utf8')

test('Admin Centre categories use explicit state-driven buttons to reveal their submenu on tap', () => {
  assert.match(portal, /<button type="button" className="admin-nav-category-trigger" aria-expanded=\{expandedCategory===category\.id\} aria-controls=/)
  assert.match(portal, /onClick=\{\(\)=>setExpandedCategory\(current=>current===category\.id\?'':category\.id\)\}/)
  assert.match(portal, /className=\{'admin-nav-category'\+\(containsActive\?' has-active':''\)\+\(expandedCategory===category\.id\?' is-expanded':''\)\}/)
  assert.match(portal, /\{expandedCategory===category\.id&&<div className="admin-nav-category-items" id=\{'admin-nav-'\+category\.id\}>/)
  assert.match(portal, /\[expandedCategory,setExpandedCategory\]=useState\('dashboard'\)/)
  assert.doesNotMatch(portal, /admin-nav-category-items[^>]*hidden=/)
})

test('every Admin Centre destination remains reachable from a category and uses a real button action', () => {
  const navBlock = portal.match(/const nav=\[(.*?)\] as const/s)?.[1]
  const categories = [...portal.matchAll(/\{id:'[^']+',label:'[^']+',icon:'[^']+',items:\[([^\]]+)\]\}/g)]
  assert.ok(navBlock, 'the existing destination registry should remain present')
  assert.equal(categories.length, 5, 'all five menu categories should remain present')
  const destinations = [...navBlock.matchAll(/\['([^']+)'/g)].map(([, id]) => id).sort()
  const groupedDestinations = categories.flatMap(([, items]) => [...items.matchAll(/'([^']+)'/g)].map(([, id]) => id)).sort()
  assert.deepEqual(groupedDestinations, destinations, 'every existing destination must appear exactly once in the grouped menu')
  assert.match(portal, /<button type="button" key=\{itemId\} className=\{tab===itemId\?'nav-item active':'nav-item'\} aria-current=/)
  assert.match(portal, /onClick=\{\(\)=>selectNavItem\(category\.id,itemId\)\}/)
})

test('navigation remains scrollable on desktop and touch-operable on mobile', () => {
  assert.match(styles, /\.admin-nav-categories\{[^}]*flex:1 1 auto[^}]*min-height:0[^}]*overflow-y:auto/)
  assert.match(styles, /\.sidebar nav\.admin-nav-categories\{[^}]*flex:0 0 auto[^}]*overflow:visible/)
  assert.match(styles, /\.admin-nav-category-trigger\{[^}]*min-height:44px[^}]*touch-action:manipulation/)
  assert.match(styles, /\.admin-nav-category-trigger\{[^}]*cursor:pointer/)
  assert.match(styles, /\.admin-nav-category-items\{display:grid/)
  assert.match(styles, /\.admin-nav-category\.is-expanded > \.admin-nav-category-items\{display:grid\}/, 'open categories must display their submenu')
  assert.match(styles, /\.app-shell\.admin-portal-embedded>\.sidebar\{[^}]*max-height:none[^}]*overflow:visible/, 'embedded mobile sidebar must not clip expanded destinations')
})

const appStyles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')

test('mobile app navigation hiding is scoped to the main app shell, not the embedded Admin Centre', () => {
  assert.match(appStyles, /@media \(max-width: 680px\)[\s\S]*?\.app-frame > \.sidebar \{ display: none; \}/)
  assert.doesNotMatch(appStyles, /@media \(max-width: 680px\)[\s\S]*?\n\s*\.sidebar \{ display: none; \}/)
})
