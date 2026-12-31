import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const source = readFileSync(new URL('../src/gift-catalog.ts', import.meta.url), 'utf8')
const encoded = source.match(/export const tikoraGiftCatalogue = (\[[\s\S]*\]) as const/)
assert.ok(encoded, 'the original TIKORA gift catalogue must exist')

const gifts = JSON.parse(encoded[1])
assert.ok(Array.isArray(gifts), 'the TIKORA gift catalogue must be an array')
assert.equal(gifts.length, 1687, 'the active TIKORA catalogue must retain all 1,687 stable gift IDs')

const ids = new Set()
const names = new Set()
const expectedBands = [
  { label: '1 coin', min: 1, max: 1 },
  { label: '2 to 9 coins', min: 2, max: 9 },
  { label: '10 to 99 coins', min: 10, max: 99 },
  { label: '100 to 999 coins', min: 100, max: 999 },
  { label: '1,000 to 9,999 coins', min: 1000, max: 9999 },
  { label: '10,000 coins and up', min: 10000, max: Number.MAX_SAFE_INTEGER },
]
const tiers = new Set(['Starter', 'Classic', 'Premium', 'Elite'])
const animationKeys = new Set(['tikora-spark', 'tikora-burst', 'tikora-arrival', 'tikora-cinematic'])
const pricePoints = new Set()

for (const [index, gift] of gifts.entries()) {
  const label = 'Gift #' + (index + 1)
  assert.ok(typeof gift.id === 'string' && gift.id.trim(), label + ' must have a stable id')
  assert.ok(!ids.has(gift.id), 'duplicate gift id: ' + gift.id)
  ids.add(gift.id)

  assert.ok(typeof gift.name === 'string' && gift.name.trim(), label + ' must have an original TIKORA name')
  assert.ok(!names.has(gift.name), 'duplicate TIKORA gift name: ' + gift.name)
  names.add(gift.name)

  assert.ok(Number.isSafeInteger(gift.coins) && gift.coins > 0, label + ' must have a positive integer coin price')
  pricePoints.add(gift.coins)
  assert.ok(tiers.has(gift.tier), label + ' has an unsupported tier')
  const band = expectedBands.find(({ min, max }) => gift.coins >= min && gift.coins <= max)
  assert.equal(gift.category, band?.label, label + ' has an incorrect coin-price band')
  assert.ok(typeof gift.emoji === 'string' && gift.emoji.length > 0, label + ' must have a TIKORA visual-family emoji')
  assert.ok(animationKeys.has(gift.animationKey), label + ' must use an original TIKORA animation preset')

  for (const field of ['imageUrl', 'image_url', 'sourceUrl', 'source_url', 'referenceUrl']) {
    assert.ok(!(field in gift), label + ' must not contain third-party media field ' + field)
  }
}

assert.equal(ids.size, 1687)
assert.equal(names.size, 1687)
assert.equal(pricePoints.size, 161, 'the existing 161 distinct coin price points must be preserved')
assert.doesNotMatch(source, /livecade\.io|tiktokcdn|TikTok|Tikora-UI-UX-References/i,
  'the runtime gift catalogue must not ship third-party artwork or source URLs')

console.log('Verified 1,687 original TIKORA gifts, unique names and stable IDs, 161 distinct coin price points, six price bands, four TIKORA animation presets, and no third-party media URLs.')
