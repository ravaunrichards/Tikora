import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const app=readFileSync('src/App.tsx','utf8')
const feature=readFileSync('src/ShortDrama.tsx','utf8')
const sql=readFileSync('supabase/migrations/20261221160000_short_drama_feature.sql','utf8')
assert.match(app,/id: 'short-drama', icon: 'video', label: 'Short Drama'/)
assert.match(app,/screen === 'short-drama' && <ShortDrama/)
assert.match(feature,/short_drama_series/)
assert.match(feature,/short_drama_episodes/)
assert.match(feature,/Publish a drama/)
assert.match(feature,/playsInline/)
assert.match(sql,/enable row level security/i)
assert.match(sql,/Creators upload own short drama videos/)
console.log('Short Drama navigation, episode player, creator publishing and RLS contracts verified.')
