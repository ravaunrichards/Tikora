import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/253_TIKORA_Original_Gift_Catalogue_Branding.sql')
const data = read('src/data.ts')
const catalogSource = read('src/gift-catalog.ts')
const app = read('src/App.tsx')
const gallery = read('src/GiftGallery.tsx')
const videoGiftTray = read('src/VideoGiftTray.tsx')
const adminPromotionalGifts = read('src/AdminPromotionalGifts.tsx')
const gifterBadgeAdmin = read('src/GifterBadgeAdmin.tsx')
const liveGiftEffect = read('src/LiveGiftEffect.tsx')
const modelViewer = read('src/Tikora3DModelViewer.tsx')
const rankings = read('src/Rankings.tsx')
const rankingCss = read('src/rankings.css')
const publicProfileCss = read('src/public-profile.css')
const styles = read('src/styles.css')
const referenceExtraction = read('scripts/extract-required-reference-assets.mjs')

const catalogMatch = catalogSource.match(/export const tikoraGiftCatalogue = (\[[\s\S]*\]) as const/)
assert.ok(catalogMatch, 'The runtime must use the original TIKORA gift catalogue')
const gifts = JSON.parse(catalogMatch[1])
assert.equal(gifts.length, 1687)
assert.equal(new Set(gifts.map((gift) => gift.id)).size, 1687)
assert.equal(new Set(gifts.map((gift) => gift.name)).size, 1687)
assert.equal(new Set(gifts.map((gift) => gift.coins)).size, 161)
assert.doesNotMatch(catalogSource, /livecade\.io|tiktokcdn|Tikora-UI-UX-References/i)
assert.doesNotMatch(catalogSource, /imageUrl|image_url|sourceUrl|source_url|referenceUrl/)

for (const fragment of [
  'tikora_gift_catalogue_branding_backup',
  'original_image_url',
  'original_source_url',
  'original_animation_key',
  'on conflict (gift_id) do nothing',
  'where active = true',
  'row_number() over (order by id collate "C")',
  'name = branded_names.new_name',
  'image_url = null',
  'source_url = null',
  "catalogue_source = 'TIKORA_ORIGINAL'",
  'animation_key = case',
  "'tikora-cinematic'",
  'grant all on public.tikora_gift_catalogue_branding_backup to service_role',
  'count(distinct name)',
]) assert.ok(migration.includes(fragment), 'Original gift migration missing safeguard: ' + fragment)

assert.doesNotMatch(migration, /set\s+coin_cost\s*=|set\s+tier\s*=|set\s+active\s*=|set\s+display_order\s*=|wallets|gift_events/i,
  'Branding migration must not change coin prices, tiers, active state, order, wallet balances or gift history.')

const extractWords = (source) => [...source.matchAll(/'([^']+)'/g)].map((match) => match[1])
const adjectiveBlock = migration.match(/adjectives as \(\s*select ARRAY\[([\s\S]*?)\]::text\[\] as words/s)
const nounBlock = migration.match(/nouns as \(\s*select ARRAY\[([\s\S]*?)\]::text\[\] as words/s)
assert.ok(adjectiveBlock && nounBlock, 'Migration must contain the deterministic TIKORA naming word lists')
const adjectives = extractWords(adjectiveBlock[1])
const nouns = extractWords(nounBlock[1])
const orderedGifts = [...gifts].sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
for (const [index, gift] of orderedGifts.entries()) {
  const expectedName = adjectives[Math.floor(index / nouns.length) % adjectives.length] + ' ' + nouns[index % nouns.length]
  assert.equal(gift.name, expectedName, 'Runtime and migration names must match for gift ID ' + gift.id)
}

assert.match(data, /import \{ tikoraGiftCatalogue \} from '\.\/gift-catalog'/)
assert.match(data, /tikoraGiftDisplayName/)
assert.match(data, /gifterLevelBadgeAsset/)
assert.match(data, /gifterLevelBadgeFallback/)
assert.match(data, /gifterLevelNames/)
assert.match(data, /gifterLevelDisplayName/)
assert.match(data, /tikoraRankingRibbonAsset/)
assert.match(data, /tikoraRankingRibbonFallback/)
assert.match(data, /giftArtworkAsset/)
assert.match(data, /giftArtworkFallback/)
assert.match(data, /tikoraGiftAnimationKey/)
assert.match(data, /gift-abyssal-sovereign/)
assert.match(data, /gift-veloce-aether-gt/)
assert.match(data, /gift-embermane-crown/)
assert.match(data, /gift-astral-meridian/)
assert.match(data, /gift-tempest-regent/)
assert.match(data, /export function gifterLevelBadgePreviewAsset\(level: number\)/)
assert.match(data, /export function gifterLevelBadgeModelAsset\(level: number\)/)
assert.match(data, /gifter-badge-level-/)
assert.match(data, /export function tikoraRankingRibbonPreviewAsset\(position: number\)/)
assert.match(data, /export function tikoraRankingRibbonModelAsset\(position: number\)/)
assert.match(data, /ranking-ribbon-position-/)
assert.match(data, /leagueTierArtworkAsset/)
assert.doesNotMatch(data, /Screenshot_20261112_020335_TikTok|Screenshot_20261112_020350_TikTok|Tikora-UI-UX-References\/main\/references\/Video%20Gifts/)

const badgeNamesBlock = data.match(/gifterLevelNames\s*=\s*\[([\s\S]*?)\]\s*as const/)
assert.ok(badgeNamesBlock, 'TIKORA must define original gifter badge names')
assert.equal(extractWords(badgeNamesBlock[1]).length, 50, 'TIKORA must define 50 original gifter badge names')

const thresholdMatch = data.match(/gifterLevelThresholds\s*=\s*\[([\s\S]*?)\]\s*as const/)
assert.ok(thresholdMatch, 'TIKORA must retain the 50-level gifter progression thresholds')
const thresholds = thresholdMatch[1].split(',').map((value) => value.trim()).filter(Boolean).map(Number).filter(Number.isFinite)
assert.equal(thresholds.length, 50)
assert.equal(thresholds[0], 1)
assert.equal(thresholds[49], 97500000)
for (let index = 1; index < thresholds.length; index += 1) {
  assert.ok(thresholds[index] > thresholds[index - 1], 'Gifter coin thresholds must remain strictly increasing')
}

assert.match(app, /tikoraGiftDisplayName\(item\.id, item\.name\)/)
assert.match(app, /tikoraGiftAnimationKey\(Number\(item\.coin_cost\)\)/)
assert.match(app, /giftArtworkAsset\(gift\.id, gift\.coins\)/)
assert.match(app, /giftArtworkFallback\(/)
assert.match(app, /artworkUrl=\{giftArtworkAsset\(/)
assert.match(liveGiftEffect, /artworkUrl\?: string \| null/)
assert.match(liveGiftEffect, /fallbackArtworkUrl\?: string \| null/)
assert.match(liveGiftEffect, /animationKey\?: string/)
assert.match(liveGiftEffect, /gift-animation-\" \+ safeAnimationKey/)
assert.match(app, /animationKey=\{tikoraGiftAnimationKey\(/)
assert.match(liveGiftEffect, /artwork \? '3d' : '2d'/)
assert.match(liveGiftEffect, /3D artwork preview/)
assert.match(liveGiftEffect, /Tikora3DModelViewer/)
assert.match(liveGiftEffect, /function glbModel/)
assert.match(modelViewer, /model-viewer\/4\.4\.0/)
assert.match(modelViewer, /camera-controls/)
assert.match(modelViewer, /prefers-reduced-motion/)
assert.match(modelViewer, /parsed\.protocol === 'https:'/)
assert.match(data, /export function giftModelAsset\(giftId: string\)/)
assert.match(gallery, /Tikora3DModelViewer/)
assert.match(gallery, /giftModelAsset\(selectedGift\.id\)/)
assert.match(gallery, /one of five original TIKORA prototypes/)
assert.match(app, /gifterLevelDisplayName/)
assert.match(app, /gifterLevelBadgeModelAsset/)
assert.match(app, /Tikora3DModelViewer/)
assert.match(app, /tikoraRankingRibbonModelAsset/)
assert.match(app, /rankingPosition: dailyRankPosition/)
assert.match(app, /dailyCreatorRankingPosition !== null/)
assert.match(app, /tikoraRankingRibbonAsset\(dailyCreatorRankingPosition\)/)
assert.match(app, /public-profile-ranking-badge/)
assert.doesNotMatch(app, /giftCatalogueReference|gift\.imageUrl|item\.image_url|item\.source_url/)

assert.match(gallery, /giftArtworkAsset\(gift\.id, gift\.coins\)/)
assert.match(gallery, /giftArtworkAsset\(selectedGift\.id, selectedGift\.coins\)/)
assert.match(gallery, /giftArtworkFallback/)
assert.doesNotMatch(gallery, /gift\.imageUrl|selectedGift\.imageUrl|gift-gallery-source|cdn\.livecade\.io|tiktokcdn/)

assert.match(videoGiftTray, /giftArtworkAsset\(gift\.id, gift\.coins\)/)
assert.match(videoGiftTray, /giftArtworkFallback/)
assert.doesNotMatch(videoGiftTray, /gift\.imageUrl/)
assert.match(adminPromotionalGifts, /giftArtworkAsset\(gift\.id, gift\.coin_cost\)/)
assert.match(adminPromotionalGifts, /giftArtworkFallback/)
assert.doesNotMatch(adminPromotionalGifts, /gift\.image_url/)
assert.match(gifterBadgeAdmin, /gifterLevelBadgeAsset\(badgeLevel\)/)
assert.match(gifterBadgeAdmin, /gifterLevelDisplayName/)


assert.match(rankings, /function RankingRibbon/)
assert.match(rankings, /Tikora3DModelViewer/)
assert.match(rankings, /tikoraRankingRibbonModelAsset/)
assert.match(rankings, /tikoraRankingRibbonAsset\(position\)/)
assert.match(rankings, /tikoraRankingRibbonFallback\(position\)/)
assert.match(rankings, /TIKORA ranking ribbons/)
assert.match(rankings, /currentTier\.artwork/)
assert.doesNotMatch(rankings, /currentTier\.reference|Tikora-UI-UX-References|DAILY_BADGES|raw\.githubusercontent\.com/)

assert.match(rankingCss, /\.tikora-ranking-ribbon img/)
assert.match(publicProfileCss, /\.public-profile-ranking-badge/)
assert.match(styles, /\.profile-daily-ranking-ribbon/)
assert.doesNotMatch(referenceExtraction, /Level_Badges_01-50_Individual|gifter-levels\/level_/)

console.log('Verified original 1,687-gift catalogue, unchanged coin-price points, reversible database backup, original 50-level gifter names and thresholds, five original 3D gift prototype mappings, 50-level badge artwork, and numbered ranking ribbons, profile ranking display, and removal of selected third-party production assets.')
