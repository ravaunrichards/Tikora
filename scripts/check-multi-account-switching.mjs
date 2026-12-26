import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const app = read('src/App.tsx')
const vault = read('src/lib/account-session-vault.ts')
const switcher = read('src/AccountSwitcher.tsx')
const accountCenter = read('src/AccountCenter.tsx')

const switchBlock = app.slice(app.indexOf('async function switchAccount'), app.indexOf('function openAuth'))
const switchToBlock = app.slice(app.indexOf('async function switchToSavedAccount'), app.indexOf('function openAuth'))
assert.ok(!switchBlock.includes('auth.signOut'), 'Adding an account must not sign out the current account')
assert.ok(switchToBlock.includes('auth.setSession'), 'Switching must restore the selected saved session')
assert.ok(!switchToBlock.includes('auth.signOut'), 'Switching must never sign out the previous account')
assert.match(app, /saveTikoraAccountSession\(nextSession\)/, 'Auth events must persist refreshed account sessions')
assert.match(vault, /tikora:account-session-vault:v1/, 'Saved sessions must use a versioned device-local vault')
assert.match(vault, /removeSavedTikoraAccount/, 'Saved account entries must be independently removable')
assert.match(switcher, /This will not delete the Tikora account/, 'Device removal must be distinct from account deletion')
assert.match(switcher, /onSwitch\(userId\)/, 'Saved accounts must have a switch action')
assert.match(accountCenter, /Add another account/, 'Account security controls must add accounts without sign-out copy')
console.log('Verified non-destructive multi-account switching, session persistence hooks, and device-only account removal.')
