import test from 'node:test';
import assert from 'node:assert/strict';
import { isTrustedNexoraMessage, NEXORA_ORIGIN } from '../src/nexora-bridge.ts';

test('accepts bridge messages only from the exact NEXORA origin and iframe window', () => {
  const frame = {};
  assert.equal(isTrustedNexoraMessage(NEXORA_ORIGIN, frame, frame), true);
  assert.equal(isTrustedNexoraMessage('https://example.com', frame, frame), false);
  assert.equal(isTrustedNexoraMessage(NEXORA_ORIGIN, {}, frame), false);
});
