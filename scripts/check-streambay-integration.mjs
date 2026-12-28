import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const app = await readFile('src/App.tsx', 'utf8')
const feature = await readFile('src/StreamBayFeature.tsx', 'utf8')
const contract = await readFile('docs/STREAMBAY_INTEGRATION.md', 'utf8')
const packageJson = JSON.parse(await readFile('package.json', 'utf8'))

assert.match(app, /type Screen =[^\\n]*'streambay'/)
assert.match(app, /registeredScreens[\\s\\S]*?'streambay'/)
assert.match(app, /immersiveScreens[\\s\\S]*?'streambay'/)
assert.match(app, /sessionRequiredScreens[\\s\\S]*?'streambay'/)
assert.match(app, /id: 'streambay', icon: 'video', label: 'StreamBay'/)
assert.match(app, /screenIds: \\[\\s*'streambay', 'gamewave', 'live', 'short-drama', 'gifts'\\s*\\]/)
assert.match(app, /<StreamBayFeature[\\s\\S]*client=\\{supabase\\}[\\s\\S]*userId=\\{session\\.user\\.id\\}/)

for (const column of ['status', 'visibility', 'media_type']) assert.ok(feature.includes(".eq('" + column + "', '"))
assert.ok(feature.includes("from('posts')"))
assert.ok(feature.includes("from('profiles')"))
assert.ok(feature.includes('avatar_path'))
assert.ok(feature.includes("record_tikora_post_view"))
assert.ok(feature.includes('p_completed: true'))
assert.ok(feature.includes("from('post_media_items')"))
assert.ok(feature.includes("createSignedUrl(row.media_path, 3600)"))
assert.ok(feature.includes("createSignedUrl(path, 3600)"))
assert.doesNotMatch(feature, /service_role|SERVICE_ROLE/)
assert.ok(app.includes("onOpenStudio={() => setScreen('studio')}"))
assert.ok(app.includes("onGoLive={() => setScreen('live')}"))
assert.match(contract, /No new user table, profile system, storage bucket, playlist schema, wallet, payment processor, LiveKit project, or production migration/)
assert.equal(packageJson.scripts['check:streambay-integration'], 'node scripts/check-streambay-integration.mjs')

console.log('StreamBay integration contract passed: shared TIKORA auth, registered navigation, published-public video query, signed private media, existing Creator Studio/LIVE handoffs, and no duplicate infrastructure.')
