import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [publicCss, appCss, layoutCss, app, packageJson] = await Promise.all([
  readFile(new URL('../src/public-profile.css', import.meta.url), 'utf8'),
  readFile(new URL('../src/styles.css', import.meta.url), 'utf8'),
  readFile(new URL('../src/profile-layouts.css', import.meta.url), 'utf8'),
  readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../package.json', import.meta.url), 'utf8').then(JSON.parse),
])

assert.match(publicCss, /\.public-profile-stats-wrap\s*\{\s*overflow:\s*visible/s, 'Public profile stats must not hide items in a horizontal scroll strip')
assert.match(appCss, /\.public-profile-page \.public-profile-stats\s*\{[\s\S]{0,240}display:\s*grid;[\s\S]{0,240}grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/, 'Viewed public profiles must override the global flex-wrap rule with one horizontal five-column row')
assert.match(publicCss, /\.public-profile-tabs\s*\{\s*flex-wrap:\s*wrap/s, 'All public profile tabs must remain visible without horizontal clipping')
assert.match(publicCss, /\.public-profile-name-line h1[\s\S]{0,180}overflow-wrap:\s*anywhere/, 'Long display names must wrap within the identity column')
assert.match(appCss, /\.profile-page \.profile-main\s*\{\s*display:\s*grid/s, 'Own profile identity must use a stable responsive grid')
assert.match(appCss, /\.profile-page \.profile-stats\s*\{[\s\S]{0,180}grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/, 'Own profile statistics must reflow into visible mobile rows')
assert.match(layoutCss, /\.profile-layout-current-preview\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/, 'Profile Layout Studio preview must collapse before narrow-screen overlap')
assert.match(layoutCss, /\.profile-layout-gallery\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/, 'Profile Layout Studio cards must stack on narrow screens')
assert.match(app, /renderPublicCreatorProfile\(\)/, 'Public creator profile route must remain present')

const publicStatsStart = app.indexOf('<div className="public-profile-stats">')
assert.notEqual(publicStatsStart, -1, 'Viewed public profile statistics must remain present')
const publicStatsEnd = app.indexOf('</div>', publicStatsStart)
assert.ok(publicStatsEnd > publicStatsStart, 'Viewed public profile statistics container must close')
const publicStatLabels = [...app.slice(publicStatsStart, publicStatsEnd).matchAll(/<span>(Following|Followers|Friends|Subscribers|Likes)<\\/span>/g)].map((match) => match[1])
assert.deepEqual(publicStatLabels, ['Following', 'Followers', 'Friends', 'Subscribers', 'Likes'], 'Viewed public profile statistics must remain in the requested order')

assert.equal(packageJson.scripts['check:profile-layouts'], 'node scripts/check-profile-layouts.mjs', 'Profile layout regression check must be registered')
assert.match(publicCss, /\.public-profile-stats[\s\S]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/, 'Public profiles must retain five horizontal metrics')
assert.match(appCss, /\.profile-page \.profile-stats[\s\S]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/, 'Signed-in profiles must retain five horizontal metrics')
assert.match(appCss, /\.profile-page \.profile-stats span[\s\S]{0,220}overflow-wrap:\s*anywhere/, 'Narrow metric labels must wrap without clipping')
console.log('Verified five horizontal profile metrics, responsive label wrapping, visible tabs, long-name wrapping, and mobile Profile Layout Studio reflow.')
