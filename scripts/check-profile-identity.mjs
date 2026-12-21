import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, data, publicProfileStyles, profileAvatar, rankings, discovery, stories] = await Promise.all([
  readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/data.ts', import.meta.url), 'utf8'),
  readFile(new URL('../src/public-profile.css', import.meta.url), 'utf8'),
  readFile(new URL('../src/ProfileAvatar.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/Rankings.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/DiscoveryHub.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/Stories.tsx', import.meta.url), 'utf8'),
])

// Reference screenshots guide the profile presentation; they must never become live account identities.
assert.match(app, /useState\(demoMode \? 'Ravaun Richards' : ''\)/, 'Sample identity must be limited to explicit demo mode')
assert.match(app, /useState\(demoMode \? 'ravaun' : ''\)/, 'Sample username must be limited to explicit demo mode')
assert.match(app, /from\('profiles'\)\.select\('username, display_name, bio, avatar_url, avatar_path, cover_url, cover_path, profile_theme, profile_wallpaper'\)\.eq\('id', userSession\.user\.id\)/, 'Authenticated profile identity and appearance must load from the signed-in Tikora profile row')
assert.match(app, /\.update\(profileUpdate\)[\s\S]{0,180}\.eq\('id', session\.user\.id\)[\s\S]{0,100}\.select\('id'\)[\s\S]{0,80}\.maybeSingle\(\)/, 'Profile saves must update only the signed-in Tikora account and confirm a row was actually persisted')
assert.match(app, /if \(!savedProfile\)[\s\S]{0,180}Profile could not be saved/, 'Profile saves must not report success when no Tikora profile row was updated')
assert.match(app, /<h2>\{profileDisplayName\}/, 'Profile heading must render the account display name')
assert.match(app, /@\{profileUsername\}/, 'Profile heading must render the account username')
assert.match(app, /\{profileBio\}/, 'Profile heading must render the account bio')
assert.match(app, /select\('id, username, display_name, avatar_url, avatar_path, bio, cover_url, cover_path'\)[\s\S]{0,260}\.neq\('id', account\.user\.id\)/, 'Creator discovery must use Tikora profiles, cover media and exclude the current account')
assert.match(data, /defaultAvatarReference = '\/assets\/reference-selected\/avatars\/default-profile-avatar-3d\.svg'/, 'Missing profile photos must use Tikora’s neutral default avatar')
assert.match(app, /const imageUrl = avatarLoadFailed \|\| !avatarUrl \? defaultAvatarReference : avatarUrl/, 'App avatars must show the default profile picture when no user image URL is available')
assert.match(app, /function Avatar\([\s\S]*?const \[avatarLoadFailed, setAvatarLoadFailed\] = useState\(false\)[\s\S]*?const \[fallbackLoadFailed, setFallbackLoadFailed\] = useState\(false\)[\s\S]*?src=\{imageUrl\}[\s\S]*?onError=\{\(\) => \{[\s\S]*?setAvatarLoadFailed\(true\)[\s\S]*?setFallbackLoadFailed\(true\)/, 'Every shared Avatar component must recover from broken profile image URLs using Tikora’s default avatar and then initials')

const heroStart = app.indexOf("<section className={'profile-hero")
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

assert.match(app, /followerCreatorIds\.includes\(creator\.id\)/, 'Friends must be mutual followers, not simply a one-way following list')
assert.match(app, /from\('blocks'\)\.select\('blocked_id'\)/, 'The signed-in account must load its own blocked list')
assert.match(app, /toggleBlock\(creatorId: string\)/, 'Creator cards must expose a real block/unblock workflow')
assert.match(app, /block_tikora_user/, 'Blocking must persist through the database RPC')
assert.match(app, /unblock_tikora_user/, 'Unblocking must persist through the database RPC')
assert.match(app, /requestCreatorCall\(peerId: string, callType: 'audio' \| 'video'\)/, 'Creator profiles must expose voice and video call actions')
assert.match(app, /callRequest=\{callRequest\}/, 'Creator call actions must start the existing LiveKit direct-call flow')
assert.match(app, /peerId=\{callRequest\?\.peerId/, 'Direct calls must target the exact creator selected from a discovery card or shared profile')
assert.match(app, /get_tikora_public_creator_like_counts/, 'Creator likes must be loaded from actual public post likes')
assert.match(app, /profile_theme: profileTheme/, 'Profile themes must be persisted in the signed-in profile row')
assert.match(app, /profile_wallpaper: profileWallpaper/, 'Profile wallpapers must be persisted in the signed-in profile row')
assert.match(app, /profileUpdate\.cover_path = nextCoverPath/, 'Profile cover images must be stored through Tikora private media')
assert.match(app, /'Friends', 'Followers', 'Following', 'Discover people', 'Blocked'/, 'Friends, Following, Discover and Blocked lists must be independently navigable')
assert.match(app, /Unfollow/, 'The follow action must expose an explicit Unfollow state')


// Every high-traffic identity surface uses a shared avatar that recovers from broken or expired URLs.
assert.match(profileAvatar, /failedUrl !== url[\s\S]*defaultAvatarReference[\s\S]*onError=/, 'Shared profile avatar must retry with the neutral default asset after the original URL fails')
assert.match(profileAvatar, /if \(\(!url \|\| failedUrl === url\) && defaultFailed\)[\s\S]*initials[\s\S]*setDefaultFailed\(true\)/, 'Shared profile avatar must fall back to initials if the default asset also fails')
assert.match(rankings, /<ProfileAvatar name=\{name\} url=\{url\}/, 'Ranking creators and LIVE hosts must use the resilient shared avatar')
assert.match(discovery, /<ProfileAvatar name=\{post\.display_name\} url=\{post\.avatar_url\}/, 'For You and discovery post authors must use the resilient shared avatar')
assert.match(discovery, /className="discovery-live-avatar" fallbackClassName="discovery-live-avatar"/, 'LIVE directory host avatars must preserve their layout while using the resilient avatar')
assert.match(discovery, /<ProfileAvatar name=\{creator\.display_name\} url=\{creator\.avatar_url\}/, 'Creator search results must use the resilient shared avatar')
assert.match(stories, /<ProfileAvatar name=\{group\.name\} url=\{group\.avatarUrl\}/, 'Story rail and viewer identities must use the resilient shared avatar')
assert.match(stories, /avatar_url, avatar_path[\s\S]*avatarUrl: avatar\.data\?\.signedUrl \?\? profile\?\.avatarUrl/, 'Stories must use the signed profile image path first and the stored avatar URL as fallback')
assert.match(app, /<ProfileAvatar name=\{profile\.displayName\} url=\{profile\.avatarUrl\}/, 'Public creator profile photos must use the resilient shared avatar')

console.log('Verified reference-matched profile presentation uses the signed-in Tikora user’s own display name, username, bio and avatar; demo identities remain demo-only.')

assert.match(app, /openRelationshipList\(profileId: string, listType: 'Friends' \| 'Followers' \| 'Following', profileName: string\)/, 'Profiles must expose a real friends/follower/following list loader')
assert.match(app, /onClick=\{\(\) => void openRelationshipList\(profile\.id, 'Followers', profile\.displayName\)\}/, 'Public profile follower counts must open the selected creator’s follower list')
assert.match(app, /onClick=\{\(\) => void openRelationshipList\(profile\.id, 'Following', profile\.displayName\)\}/, 'Public profile following counts must open the selected creator’s following list')
assert.match(app, /renderRelationshipListDialog\(\)/, 'Follower and following lists must render in an accessible dialog')
