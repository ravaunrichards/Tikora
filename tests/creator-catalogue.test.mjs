import test from 'node:test'
import assert from 'node:assert/strict'
import { creatorEffects, stickerCategories, creatorStickers } from '../src/modules/creator/catalogue.ts'

test('Creator owns its existing effects and sticker catalogues', () => {
  assert.ok(Array.isArray(creatorEffects))
  assert.ok(creatorEffects.length > 0)
  assert.ok(Array.isArray(stickerCategories))
  assert.ok(stickerCategories.length > 0)
  assert.ok(Array.isArray(creatorStickers))
  assert.ok(creatorStickers.length > 0)
  assert.ok(creatorEffects.every(Boolean))
  assert.ok(creatorStickers.every(Boolean))
})
