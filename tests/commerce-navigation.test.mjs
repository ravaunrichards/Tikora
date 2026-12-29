import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const workspace = readFileSync(new URL('../src/CommerceWorkspace.tsx', import.meta.url), 'utf8')
const styles = readFileSync(new URL('../src/commerce-workspace.css', import.meta.url), 'utf8')

const marketplaceScreens = ['marketplace', 'buyer-centre', 'seller-centre', 'business-commerce', 'services-marketplace', 'commerce-orders']
const posScreens = ['tikpoint-pos', 'pos-checkout', 'pos-inventory', 'pos-sales', 'pos-customers', 'pos-reports']
const allScreens = [...marketplaceScreens, ...posScreens]

test('commerce destinations are registered, discoverable and session-gated', () => {
  for (const screen of allScreens) {
    assert.match(app, new RegExp("'" + screen + "'"), screen + ' must be present in TIKORA routing')
    assert.match(app, new RegExp("sessionRequiredScreens[\\s\\S]*?'" + screen + "'"), screen + ' must require TIKORA authentication')
    assert.match(app, new RegExp("registeredScreens[\\s\\S]*?'" + screen + "'"), screen + ' must be registered for route validation')
  }
  assert.ok(app.includes("title: 'Shopping & Commerce'"))
  assert.ok(app.includes("screenIds: ['marketplace'"))
  assert.ok(app.includes("title: 'Business Operations'"))
  assert.ok(app.includes("screenIds: ['tikpoint-pos'"))
})

test('Marketplace and TikPoint POS render separate workspaces with dedicated subviews', () => {
  assert.match(app, /kind="marketplace"/)
  assert.match(app, /kind="pos"/)
  for (const screen of allScreens) assert.ok(workspace.includes("'" + screen + "'"), screen + ' must have a workspace definition')
  assert.match(workspace, /aria-label=\{kind === 'marketplace' \? 'Marketplace navigation' : 'TikPoint POS navigation'\}/)
})

test('commerce workspace styles support narrow mobile screens', () => {
  assert.match(styles, /@media\(max-width:850px\)/)
  assert.match(styles, /@media\(max-width:540px\)/)
  assert.match(styles, /grid-template-columns:1fr/)
})
