import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/253_TIKORA_Original_Gift_Catalogue_Branding.sql')
const data = read('src/data.ts')
const app = read('src/App.tsx')
const gallery = read('src/GiftGallery.tsx')
const rankings = read('src/Rankings.tsx')
const rankingCss = read('src/rankings.css')
const giftSnapshotSource = read('src/gift-catalog.ts')
const giftSnapshotEncoded = giftSnapshotSource.match(/const referenceGiftCatalogueJson = ("(?:\\.|[^"\\])*")/s)
assert.ok(giftSnapshotEncoded, 'The original source snapshot must remain available for audit only')
const referenceGifts = JSON.parse(JSON.parse(giftSnapshotEncoded[1]))
const extractWords = (source) => [...source.matchAll(/'([^']+)'/g)].map((match) => match[1])
const adjectives = extractWords(data.match(/tikoraGiftAdjectives\s*=\s*\[([\s\S]*?)\]\s*as const/)[1])
const nouns = extractWords(data.match(/tikoraGiftNouns\s*=\s*\[([\s\S]*?)\]\s*as const/)[1])
const sqlAdjectives = extractWords(migration.match(/adjectives as \(\s*select ARRAY\[([\s\S]*?)\]::text\[\] as words/s)[1])
const sqlNouns = extractWords(migration.match(/nouns as \(\s*select ARRAY\[([\s\S]*?)\]::text\[\] as words/s)[1])
assert.deepEqual(adjectives, sqlAdjectives, 'Runtime and database gift-name adjective sets must match exactly')
assert.deepEqual(nouns, sqlNouns, 'Runtime and database gift-name noun sets must match exactly')
const orderedReferenceGifts = [...referenceGifts].sort((left, right) => left.id.localeCompare(right.id))
const generatedNames = orderedReferenceGifts.map((gift, index) =>
  adjectives[Math.floor(index / nouns.length) % adjectives.length] + ' ' + nouns[index % nouns.length],
)
assert.equal(orderedReferenceGifts.length, 1687, 'The active catalogue source snapshot must remain complete')
assert.equal(new Set(generatedNames).size, 1687, 'Every active gift must receive a unique original TIKORA name')

for (const fragment of [
  'tikora_gift_catalogue_branding_backup',
  'original_image_url',
  'original_source_url',
  'on conflict (gift_id) do nothing',
  'where active = true',
  'row_number() over (order by id)',
  "name = branded_names.new_name",
  'image_url = null',
  'source_url = null',
  "catalogue_source = 'TIKORA_ORIGINAL'",
  'grant all on public.tikora_gift_catalogue_branding_backup to service_role',
  'count(distinct name)',
]) assert.ok(migration.includes(fragment), 'Original gift migration missing safeguard: ' + fragment)

assert.doesNotMatch(migration, /set\s+coin_cost\s*=|set\s+tier\s*=|set\s+active\s*=|set\s+display_order\s*=|wallets|gift_events/i,
  'Branding migration must not change financial, activity, ordering or historical ledger records.')
assert.match(data, /tikoraGiftDisplayName/)
assert.match(data, /giftArtworkAsset/)
assert.match(data, /Tikora_Original_Assets\/main\/assets\/live-gifts\/generated\/gift-family-/)
assert.match(data, /variants\/variant-/)
assert.match(data, /Tikora_Original_Assets\/main\/assets\/badges-achievements\/generated\/gifter-level-/)
assert.match(data, /rank-ribbon-/)
assert.match(data, /gifterLevelBadgeFallback/)
assert.match(data, /giftArtworkFallback/)
assert.match(data, /tikoraRankingRibbonFallback/)
assert.match(data, /delete originalFreeGift\.imageUrl/)
assert.match(data, /delete originalFreeGift\.sourceUrl/)
assert.match(data, /gifterLevelBadgeAsset/)
assert.match(data, /gifterLevelNames/)
assert.match(data, /gifterLevelDisplayName/)
const badgeNamesBlock = data.match(/gifterLevelNames\s*=\s*\[([\s\S]*?)\]\s*as const/)
assert.ok(badgeNamesBlock, 'TIKORA must define original gifter badge names')
assert.equal([...badgeNamesBlock[1].matchAll(/'[^']+'/g)].length, 50, 'TIKORA must define 50 unique gifter badge names')
assert.match(data, /tikoraRankingRibbonAsset/)
assert.match(data, /leagueTierArtworkAsset/)
assert.doesNotMatch(data, /Screenshot_20261112_020335_TikTok|Screenshot_20261112_020350_TikTok|Tikora-UI-UX-References\/main\/references\/Video%20Gifts/)
assert.match(app, /tikoraGiftDisplayName\(item\.id, item\.name\)/)
assert.match(app, /giftArtworkAsset\(gift\.id, gift\.coins\)/)
assert.match(app, /gifterLevelBadgeFallback\(/)
assert.match(app, /giftArtworkFallback\(/)
assert.match(app, /tikoraRankingRibbonFallback\(/)
assert.match(app, /gifterLevelDisplayName/)
assert.match(app, /rankingPosition: dailyRankPosition/)
assert.match(app, /dailyCreatorRankingPosition !== null/)
assert.match(app, /tikoraRankingRibbonAsset\(dailyCreatorRankingPosition\)/)
assert.match(app, /public-profile-ranking-badge/)
assert.doesNotMatch(app, /giftCatalogueReference|gift\.imageUrl|item\.image_url|item\.source_url/)
assert.match(gallery, /giftArtworkAsset\(gift\.id, gift\.coins\)/)
assert.match(gallery, /giftArtworkAsset\(selectedGift\.id, selectedGift\.coins\)/)
assert.doesNotMatch(gallery, /gift\.imageUrl|selectedGift\.imageUrl|gift-gallery-source|cdn\.livecade\.io|tiktokcdn/)
assert.match(rankings, /function RankingRibbon/)
assert.match(rankings, /tikoraRankingRibbonAsset\(position\)/)
assert.match(rankings, /tikoraRankingRibbonFallback\(position\)/)
assert.match(rankings, /TIKORA ranking ribbons/)
assert.match(rankings, /currentTier\.artwork/)
assert.doesNotMatch(rankings, /currentTier\.reference/)
assert.doesNotMatch(rankings, /Tikora-UI-UX-References|DAILY_BADGES|raw\.githubusercontent\.com/)
assert.match(rankingCss, /\.tikora-ranking-ribbon/)
assert.match(read('src/public-profile.css'), /\.public-profile-ranking-badge/)
assert.match(read('src/styles.css'), /\.profile-daily-ranking-ribbon/)

const thresholdMatch = data.match(/gifterLevelThresholds\s*=\s*\[([\s\S]*?)\]\s*as const/)
assert.ok(thresholdMatch, 'Original 50-level gifter thresholds must remain available')
const thresholds = thresholdMatch[1].split(',').map((value) => Number(value.trim())).filter(Number.isFinite)
assert.equal(thresholds.length, 50, 'TIKORA must retain all 50 gifter progression levels')
assert.equal(thresholds[0], 1)
assert.equal(thresholds[49], 97500000)
for (let index = 1; index < thresholds.length; index += 1) {
  assert.ok(thresholds[index] > thresholds[index - 1], 'Gifter coin thresholds must remain strictly increasing')
}

console.log('TIKORA original gift branding, reversible backup, unchanged coin-price boundaries, original badge artwork, and original numbered ranking ribbon wiring verified.')
