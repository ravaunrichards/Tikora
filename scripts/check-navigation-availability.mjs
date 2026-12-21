import { readFileSync } from 'node:fs'

function fail(message) {
  console.error('Navigation availability check failed: ' + message)
  process.exit(1)
}

const app = readFileSync('src/App.tsx', 'utf8')
const styles = readFileSync('src/styles.css', 'utf8')

const navigationBlock = app.match(/const navigation:\s*\{[\s\S]*?\}\[\]\s*=\s*\[([\s\S]*?)\n\]/)
if (!navigationBlock) fail('The primary navigation registry could not be found.')

for (const id of ['home', 'discover', 'league', 'gifts', 'inbox', 'profile', 'more', 'short-drama']) {
  if (!navigationBlock[1].includes(`id: '${id}'`)) {
    fail(`Existing primary destination "${id}" was removed from the menu registry.`)
  }
}

if (!/const featureItems = \[[\s\S]*?navigation\.filter\(\(item\) => item\.id !== 'more'\)/.test(app)) {
  fail('The More directory must derive its destinations from the primary navigation registry.')
}
if (!/featureItems\.map\(\(item\) => \(/.test(app)) {
  fail('The More directory does not render every registered primary destination.')
}
if (!app.includes("...(isAdmin ? [{ id: 'admin' as Screen, icon: 'admin', label: 'Admin Centre' }] : [])")) {
  fail('Admin Centre must remain available to administrators in the feature directory.')
}
if (!/screen === 'more'/.test(app) || !/onClick=\{\(\) => setScreen\('more'\)\}/.test(app)) {
  fail('The mobile More destination must remain available as the feature-directory entry point.')
}

if (!app.includes('wallet-recharge-nav') || !app.includes('aria-label="Recharge coins"')) {
  fail('Recharge coins must have a dedicated, visible action in the desktop primary menu.')
}
if (!/className="button button-primary"[^>]*>[\s\S]*?Recharge coins\s*<span>→<\/span><\/button>/.test(app)) {
  fail('Recharge coins must remain directly accessible from the mobile More feature directory.')
}

const sidebarRule = styles.match(/\.sidebar\s*\{([^}]*)\}/)
if (!sidebarRule || !/overflow-y:\s*auto/.test(sidebarRule[1])) {
  fail('The desktop sidebar must scroll when the menu exceeds the viewport height.')
}
if (!/\.sidebar-nav\s*\{[^}]*flex-shrink:\s*0/s.test(styles)) {
  fail('Primary menu rows must retain their natural height instead of being compressed out of view.')
}
if (/sidebar-spacer/.test(app) || /\.sidebar-spacer\s*\{/.test(styles)) {
  fail('The removed promotional spacer must not return to the sidebar.')
}
if (!/\.sidebar-account\s*\{[^}]*flex-shrink:\s*0/s.test(styles)) {
  fail('The account footer must retain its natural height while the navigation scrolls.')
}

console.log('Verified: existing primary destinations are preserved, new primary destinations flow into the mobile feature directory, Admin Centre remains role-gated, and the desktop sidebar can scroll without compressing menu rows.')
