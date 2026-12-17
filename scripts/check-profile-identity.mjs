import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, data, publicProfileStyles] = await Promise.all([
  readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/data.ts', import.meta.url), 'utf8'),
  readFile(new URL('../src/public-profile.css', import.meta.url), 'utf8'),
])

// Reference screenshots guide the profile presentation; they must never become live account identities.
assert.match(app, /useState\(demoMode \? 'Ravaun Richards' : ''\)/, 'Sample identity must be limited to explicit demo mode')
assert.match(app, /useState\(demoMode \? 'ravaun' : ''\)/, 'Sample username must be limited to explicit demo mode')
assert.match(app, /from\('profiles'\)\.select\('username, display_name, bio, avatar_url, avatar_path'\)\.eq\('id', userSession\.user\.id\)/, 'Authenticated profile identity must load from the signed-in Tikora profile row')
assert.match(app, /\.update\(profileUpdate\)[\s\S]{0,180}\.eq\('id', session\.user\.id\)[\s\S]{0,100}\.select\('id'\)[\s\S]{0,80}\.maybeSingle\(\)/, 'Profile saves must update only the signed-in Tikora account and confirm a row was actually persisted')
assert.match(app, /if \(!savedProfile\)[\s\S]{0,180}Profile could not be saved/, 'Profile saves must not report success when no Tikora profile row was updated')
assert.match(app, /<h2>\{profileDisplayName\}/, 'Profile heading must render the account display name')
assert.match(app, /@\{profileUsername\}/, 'Profile heading must render the account username')
assert.match(app, /\{profileBio\}/, 'Profile heading must render the account bio')
assert.match(app, /select\('id, username, display_name, avatar_url, avatar_path, bio'\)[\s\S]{0,220}\.neq\('id', account\.user\.id\)/, 'Creator discovery must use Tikora profiles and exclude the current account')
assert.match(data, /defaultAvatarReference = '\/assets\/reference-selected\/avatars\/default-profile-avatar-3d\.svg'/, 'Missing profile photos must use Tikora’s neutral default avatar')

const heroStart = app.indexOf('<section className="profile-hero">')
assert.notEqual(heroStart, -1, 'Reference-matched profile hero must exist')
const heroEnd = app.indexOf('</section>', heroStart)
assert.notEqual(heroEnd, -1, 'Profile hero must be a complete section')
const profileHero = app.slice(heroStart, heroEnd)
assert.doesNotMatch(profileHero, /Nia James|Marcus Reid|Keisha Bloom|Jay Rivers|Sol Bennett/, 'Demo/reference identities must not be hard-coded into the live profile hero')

// Public creator profiles must resolve from Tikora records, show public-only moments and preserve own-profile editing.
assert.match(app, /async function openCreatorProfile\(identifier: string, byUsername = false\)/, 'Creator cards and profile links must open registered Tikora profiles')
assert.match(app, /\.eq\('visibility', 'public'\)/, 'Public creator profile feeds must request public moments only')
assert.match(app, /function renderPublicCreatorProfile\(\)/, 'A public creator profile presentation must exist')
assert.match(app, /publicCreatorCounts\.followers/, 'Public creator profiles must display their follower count')
assert.match(app, /onClick=\{\(\) => void openCreatorProfile\(creator\.id\)\}/, 'Creator discovery cards must link to their public profile')
assert.match(app, /navigator\.clipboard\.writeText\(profileUrl\)/, 'Creator profile links must be shareable')
assert.match(app, /async function shareOwnProfile\(\)/, 'The signed-in creator must be able to share their own profile')
assert.match(app, /onClick=\{\(\) => void shareOwnProfile\(\)\}/, 'The signed-in profile page must expose its own share action')
assert.match(app, /if \(publicCreatorProfile\) return renderPublicCreatorProfile\(\)/, 'The profile route must distinguish a viewed creator from the signed-in account')
assert.match(app, /get\('profile'\)/, 'Shared profile URLs must resolve by username')
assert.match(publicProfileStyles, /\.public-profile-hero/, 'Public profile styling must be included in the app bundle')
assert.match(publicProfileStyles, /@media\(max-width:760px\)/, 'Public profiles must include mobile-responsive layout rules')

console.log('Verified reference-matched profile presentation uses the signed-in Tikora user’s own display name, username, bio and avatar; demo identities remain demo-only.')
