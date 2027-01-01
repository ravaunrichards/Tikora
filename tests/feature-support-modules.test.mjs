import test from 'node:test'
import assert from 'node:assert/strict'
import { getMessageMediaType } from '../src/modules/messaging/media.ts'
import { resolveTikoraEffectFilter } from '../src/modules/media/effects.ts'

test('messaging infers supported media types from stored file extensions', () => {
  assert.equal(getMessageMediaType(undefined, 'uploads/photo.JPG'), 'image/jpeg')
  assert.equal(getMessageMediaType(null, 'uploads/photo.webp'), 'image/webp')
  assert.equal(getMessageMediaType(undefined, 'uploads/clip.mp4'), 'video/mp4')
  assert.equal(getMessageMediaType(undefined, 'uploads/voice.m4a'), 'audio/mp4')
  assert.equal(getMessageMediaType(undefined, 'uploads/voice.ogg'), 'audio/ogg')
  assert.equal(getMessageMediaType(undefined, 'uploads/file.unknown'), 'application/octet-stream')
  assert.equal(getMessageMediaType(undefined, 'uploads/no-extension'), 'application/octet-stream')
})

test('explicit message media type takes precedence over the file extension', () => {
  assert.equal(getMessageMediaType('image/png', 'uploads/photo.jpg'), 'image/png')
})

test('media exposes the existing creator effect filters and safe unknown fallback', () => {
  assert.equal(resolveTikoraEffectFilter('Cute Hearts'), 'saturate(1.12) brightness(1.04)')
  assert.equal(resolveTikoraEffectFilter('Golden Hour'), 'sepia(.2) saturate(1.22) brightness(1.08)')
  assert.equal(resolveTikoraEffectFilter('unknown effect'), 'none')
})
