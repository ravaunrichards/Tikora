import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../src/gift-catalog.ts', import.meta.url), 'utf8');
const encoded = source.match(/const referenceGiftCatalogueJson = ("(?:\\.|[^"\\])*")/s);
assert.ok(encoded, 'the reference gift catalogue JSON must exist');

const gifts = JSON.parse(JSON.parse(encoded[1]));
assert.ok(Array.isArray(gifts), 'the reference gift catalogue must be an array');
assert.equal(gifts.length, 1687, 'the dated 2026-12-14 snapshot must retain all 1,687 entries');

const snapshotDate = source.match(/giftCatalogueSnapshotDate = '([^']+)'/)?.[1];
assert.equal(snapshotDate, '2026-12-14', 'catalogue snapshot date must match the reviewed source snapshot');
assert.ok(source.includes("giftCatalogueSourceUrl = 'https://livecade.io/tiktok-gift-list/'"),
  'catalogue source provenance must remain explicit');

const ids = new Set();
const namePricePairs = new Set();
const expectedBands = [
  { label: '1 coin', min: 1, max: 1 },
  { label: '2 to 9 coins', min: 2, max: 9 },
  { label: '10 to 99 coins', min: 10, max: 99 },
  { label: '100 to 999 coins', min: 100, max: 999 },
  { label: '1,000 to 9,999 coins', min: 1000, max: 9999 },
  { label: '10,000 coins and up', min: 10000, max: Number.MAX_SAFE_INTEGER },
];
const tiers = new Set(['Starter', 'Classic', 'Premium', 'Elite']);

for (const [index, gift] of gifts.entries()) {
  const label = 'Gift #' + (index + 1);
  assert.ok(typeof gift.id === 'string' && gift.id.trim(), label + ' must have an id');
  assert.ok(!ids.has(gift.id), 'duplicate gift id: ' + gift.id);
  ids.add(gift.id);

  assert.ok(typeof gift.name === 'string' && gift.name.trim(), label + ' must have a name');
  assert.ok(Number.isSafeInteger(gift.coins) && gift.coins > 0, label + ' must have a positive integer coin price');
  const pair = gift.name.trim().toLocaleLowerCase() + '|' + gift.coins;
  assert.ok(!namePricePairs.has(pair), 'duplicate gift name/coin-price pair: ' + pair);
  namePricePairs.add(pair);

  assert.ok(tiers.has(gift.tier), label + ' has an unsupported tier');
  const band = expectedBands.find(({ min, max }) => gift.coins >= min && gift.coins <= max);
  assert.equal(gift.category, band?.label, label + ' has an incorrect coin-price band');

  assert.ok(typeof gift.emoji === 'string' && gift.emoji.length > 0, label + ' must have a fallback emoji');
  assert.ok(typeof gift.animationKey === 'string' && gift.animationKey.trim(), label + ' must have an animation key');

  const image = new URL(gift.imageUrl);
  assert.equal(image.protocol, 'https:', label + ' artwork must use HTTPS');
  const artworkPathByHost = new Map([
    ['cdn.livecade.io', '/gifts/'],
    ['p16-webcast.tiktokcdn.com', '/img/'],
  ]);
  const expectedArtworkPath = artworkPathByHost.get(image.hostname);
  assert.ok(expectedArtworkPath, label + ' artwork must use a recorded source CDN');
  assert.ok(image.pathname.startsWith(expectedArtworkPath), label + ' artwork URL must use its source gift-image path');

  const detail = new URL(gift.sourceUrl);
  assert.equal(detail.protocol, 'https:', label + ' detail URL must use HTTPS');
  assert.equal(detail.hostname, 'livecade.io', label + ' detail URL must remain on the catalogue source');
  assert.ok(detail.pathname.startsWith('/tiktok-gifts/'), label + ' detail URL must point to a gift detail page');
}

assert.equal(namePricePairs.size, gifts.length, 'every name/price pair must be unique');
console.log('Verified ' + gifts.length + ' unique gifts, coin prices, six price bands, tiers, artwork URLs and source detail links.');
