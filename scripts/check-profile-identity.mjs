import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const [app, data, publicProfileStyles, profileAvatar, rankings, discovery, stories, avatarResolver, profileRevision, academyHost, meetWave, appStyles, profileLayouts, profileLayoutStudio, profileLayoutStyles] = await Promise.all([
  readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/data.ts', import.meta.url), 'utf8'),
  readFile(new URL('../src/public-profile.css', import.meta.url), 'utf8'),
  readFile(new URL('../src/ProfileAvatar.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/Rankings.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/DiscoveryHub.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/Stories.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/lib/profile-avatar.ts', import.meta.url), 'utf8'),
  readFile(new URL('../src/lib/profile-revision.ts', import.meta.url), 'utf8'),
  readFile(new URL('../src/TikoraAcademyFeature.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/MeetWave.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/styles.css', import.meta.url), 'utf8'),
  readFile(new URL('../src/profile-layouts.ts', import.meta.url), 'utf8'),
  readFile(new URL('../src/ProfileLayoutStudio.tsx', import.meta.url), 'utf8'),
  readFile(new URL('../src/profile-layouts.css', import.meta.url), 'utf8'),
])

// Reference screenshots guide the profile presentation; they must never become live account identities.
assert.match(app, /useState\(demoMode \? 'Ravaun Richards' : ''\)/, 'Sample identity must be limited to explicit demo mode')
assert.match(app, /useState\(demoMode \? 'ravaun' : ''\)/, 'Sample username must be limited to explicit demo mode')
assert.match(app, /from\('profiles'\)\.select\('username, display_name, bio, avatar_url, avatar_path, cover_url, cover_path, profile_theme, profile_wallpaper, profile_layout'\)\.eq\('id', userSession\.user\.id\)/, 'Authenticated profile identity and appearance must load from the signed-in Tikora profile row')
assert.match(app, /\.update\(profileUpdate\)[\s\S]{0,180}\.eq\('id', session\.user\.id\)[\s\S]{0,100}\.select\('id'\)[\s\S]{0,80}\.maybeSingle\(\)/, 'Profile saves must update only the signed-in Tikora account and confirm a row was actually persisted')
assert.match(app, /if \(!savedProfile\)[\s\S]{0,180}Profile could not be saved/, 'Profile saves must not report success when no Tikora profile row was updated')
assert.match(app, /<h2>\{profileDisplayName\}/, 'Profile heading must render the account display name')
assert.match(app, /@\{profileUsername\}/, 'Profile heading must render the account username')
assert.match(app, /\{profileBio\}/, 'Profile heading must render the account bio')
assert.match(app, /select\('id, username, display_name, avatar_url, avatar_path, bio, cover_url, cover_path'\)[\s\S]{0,260}\.neq\('id', account\.user\.id\)/, 'Creator discovery must use Tikora profiles, cover media and exclude the current account')
assert.match(data, /defaultAvatarReference = '\/assets\/reference-selected\/avatars\/default-profile-avatar-3d\.svg'/, 'Missing profile photos must use Tikora’s neutral default avatar')
assert.match(app, /useCanonicalProfileAvatar\(userId, avatarUrl \|\| null\)/, 'App avatar surfaces must resolve their canonical image by user ID')
assert.match(app, /onError=\{\(\) => \{ if \(userId\) void refresh\(\)/, 'App avatars must refresh expired signed URLs and fall back to initials')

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
assert.match(avatarResolver, /from\('profiles'\)\.select\('avatar_path, avatar_url'\)/, 'Canonical avatar resolver must read the current profile row')
assert.match(avatarResolver, /storage\.from\('tikora-media'\)\.createSignedUrl\(profile\.avatar_path, 3600\)/, 'Canonical avatar resolver must sign the uploaded photo from Tikora private media')
assert.match(avatarResolver, /CACHE_TTL_MS/, 'Canonical avatar resolver must cache signed URLs to avoid repeated profile queries')
assert.match(app, /invalidateCanonicalProfileAvatar\(session\.user\.id\)/, 'Changing a profile photo must invalidate the cached avatar immediately')
assert.match(profileAvatar, /useCanonicalProfileAvatar\(userId, url\)/, 'Shared profile avatars must resolve canonical uploaded photos by account ID')
assert.match(profileAvatar, /if \(!src \|\| failed\)[\s\S]*initials/, 'Unavailable profile images must use initials rather than an unrelated portrait')
assert.match(rankings, /<ProfileAvatar name=\{name\} userId=\{userId\} url=\{url\}/, 'Ranking creators and LIVE hosts must resolve canonical avatars by ID')
assert.match(discovery, /<ProfileAvatar name=\{post\.display_name\} userId=\{post\.author_id\} url=\{post\.avatar_url\}/, 'Feed post authors must resolve canonical avatars by author ID')
assert.match(discovery, /className="discovery-live-avatar" fallbackClassName="discovery-live-avatar"/, 'LIVE directory host avatars must preserve their layout while using the resilient avatar')
assert.match(discovery, /<ProfileAvatar name=\{creator\.display_name\} userId=\{creator\.creator_id\} url=\{creator\.avatar_url\}/, 'Creator search results must resolve canonical avatars by creator ID')
assert.match(stories, /<ProfileAvatar name=\{group\.name\} userId=\{group\.creatorId\} url=\{group\.avatarUrl\}/, 'Story rail and viewer identities must resolve canonical avatars by creator ID')
assert.match(stories, /avatar_url, avatar_path[\s\S]*avatarUrl: avatar\.data\?\.signedUrl \?\? profile\?\.avatarUrl/, 'Stories must use the signed profile image path first and the stored avatar URL as fallback')
assert.match(app, /<ProfileAvatar name=\{profile\.displayName\} userId=\{profile\.id\} url=\{profile\.avatarUrl\}/, 'Public creator profile photos must resolve canonical avatars by profile ID')

assert.ok(profileRevision.includes('Math.imul(hash, 0x01000193)'), 'Cross-feature profile revisions must be deterministic and bounded')
assert.match(academyHost, /createTikoraProfileRevision/, 'Academy profile acknowledgements must use bounded profile revisions')
assert.match(academyHost, /canonicalProfile\.displayName/, 'Academy must receive the canonical TIKORA display name rather than use auth metadata as its source of truth')
assert.match(academyHost, /canonicalProfile\.avatarUrl/, 'Academy identity bridge must receive the canonical TIKORA profile photo')
assert.match(academyHost, /canonicalProfile\.coverUrl/, 'Academy identity bridge must receive the canonical TIKORA cover image')
assert.match(academyHost, /canonicalProfile\.username/, 'Academy identity bridge must receive the canonical TIKORA username')
assert.match(app, /<TikoraAcademyFeature session=\{session\} canonicalProfile=/, 'The main app must pass the shared profile into Academy')
assert.match(app, /<MeetWave onClose=\{\(\) => setScreen\('home'\)\} canonicalProfile=/, 'The main app must pass the shared profile into MeetWave')
assert.match(app, /<div><strong>\{profileDisplayName \|\| session\?\.user\.user_metadata\?\.display_name/, 'The main account menu must prefer the canonical profile display name over auth metadata')
assert.match(app, /name: profileDisplayName \|\| liveUser\.user_metadata\?\.display_name/, 'LIVE creator identity must prefer the canonical profile display name')
assert.match(app, /handle: '@' \+ \(profileUsername \|\| liveUser\.user_metadata\?\.username/, 'LIVE creator identity must prefer the canonical profile username')
assert.match(meetWave, /<ProfileAvatar name=\{label\} userId=\{participant\.identity\}/, 'MeetWave participant tiles must resolve the same canonical avatar by user ID')
assert.match(meetWave, /canonicalProfile\.displayName \|\| user\?\.user_metadata/, 'MeetWave must prefer canonical TIKORA profile names over auth metadata')

assert.ok(app.includes('onClick={() => setLiveRoomPreview(item)}'), 'Public LIVE cards must open an outside-room preview instead of immediately joining')
assert.ok(app.includes('Preview only. You have not entered this room'), 'Outside-room preview must clearly preserve non-participant state')
assert.ok(app.includes('liveRoomPreview.host.coverUrl'), 'LIVE preview must use the canonical creator cover image when available')
assert.ok(appStyles.includes('.live-preview-backdrop'), 'Outside-room preview must have a responsive overlay presentation')

console.log('Verified reference-matched profile presentation uses the signed-in Tikora user’s own display name, username, bio and avatar; demo identities remain demo-only.')

assert.match(app, /openRelationshipList\(profileId: string, listType: 'Friends' \| 'Followers' \| 'Following', profileName: string\)/, 'Profiles must expose a real friends/follower/following list loader')
assert.match(app, /onClick=\{\(\) => void openRelationshipList\(profile\.id, 'Followers', profile\.displayName\)\}/, 'Public profile follower counts must open the selected creator’s follower list')
assert.match(app, /onClick=\{\(\) => void openRelationshipList\(profile\.id, 'Following', profile\.displayName\)\}/, 'Public profile following counts must open the selected creator’s following list')
assert.match(app, /renderRelationshipListDialog\(\)/, 'Follower and following lists must render in an accessible dialog')


// Profile layouts are presentation preferences; the original design remains the default and every choice persists on the account.
assert.match(app, /async function saveProfileLayout\(\)/, 'Users must be able to save a selected profile layout')
assert.match(app, /profileLayout: isProfileLayoutId\(profile\.profile_layout\)/, 'Public creator profiles must use their saved profile layout')
assert.match(app, /profile-layout-' \+ profileLayout/, 'The own profile must render only the saved layout; an uncommitted studio preview must not change the active profile')
assert.match(app, /screen === 'profile-layout-studio' && <ProfileLayoutStudio/, 'Profile Layout Studio must be a dedicated full-page destination')
assert.match(app, /onClick=\{\(\) => setScreen\('profile-layout-studio'\)\}/, 'Users must be able to open the dedicated studio from their profile')
assert.match(profileLayoutStudio, /Preview only/, 'Unapplied designs must be clearly identified as previews')
assert.match(profileLayoutStudio, /Apply profile design/, 'Applying a profile design must require an explicit confirmation action')
const layoutIds = [...profileLayouts.matchAll(/\bid: '([^']+)'/g)].map((match) => match[1])
assert.equal(layoutIds.length, 17, 'The profile layout collection must contain the original layout and 16 alternatives')
assert.equal(layoutIds[0], 'tikora-original', 'The original Tikora layout must remain the default')
assert.match(profileLayouts, /export const DEFAULT_PROFILE_LAYOUT: ProfileLayoutId = 'tikora-original'/)
assert.match(profileLayoutStudio, /aria-pressed=/, 'Layout Studio choices must be accessible')
assert.match(profileLayoutStudio, /Apply profile design/, 'Layout Studio must offer an explicit apply action')
assert.match(profileLayoutStyles, /profile-layout-meeting-virtual-presence/, 'All profile layout structures must have presentation styles')
