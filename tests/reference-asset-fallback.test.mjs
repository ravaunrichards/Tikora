import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('reference asset extraction uses a pinned immutable CDN fallback and retries transient rate limits', async () => {
  const source = await readFile(new URL('../scripts/extract-required-reference-assets.mjs', import.meta.url), 'utf8');
  assert.match(source, /const REFERENCE_ASSET_COMMIT = '[a-f0-9]{40}'/);
  assert.match(source, /rawcdn\.githack\.com\/ravaunrichards\/Tikora-UI-UX-References/);
  assert.match(source, /cdn\.jsdelivr\.net\/gh\/ravaunrichards\/Tikora-UI-UX-References/);
  assert.match(source, /response\.status === 403 \|\| response\.status === 429 \|\| response\.status >= 500/);
  assert.match(source, /for \(let attempt = 0; attempt < 3; attempt \+= 1\)/);
});
