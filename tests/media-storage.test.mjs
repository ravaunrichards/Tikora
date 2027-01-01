import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveTikoraMediaExtension } from '../src/modules/media/storage.ts'

test('Media preserves its supported image, video and audio extension mapping', () => {
  const supported = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/m4a': 'm4a',
    'audio/aac': 'aac',
    'audio/x-aac': 'aac',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/wave': 'wav',
    'audio/ogg': 'ogg',
    'audio/webm': 'webm',
  }
  for (const [mime, extension] of Object.entries(supported)) {
    assert.equal(resolveTikoraMediaExtension(mime), extension)
  }
})

test('Media storage normalizes MIME parameters and rejects unsupported types', () => {
  assert.equal(resolveTikoraMediaExtension(' IMAGE/PNG ; charset=binary '), 'png')
  assert.equal(resolveTikoraMediaExtension('application/pdf'), undefined)
  assert.equal(resolveTikoraMediaExtension(''), undefined)
})
