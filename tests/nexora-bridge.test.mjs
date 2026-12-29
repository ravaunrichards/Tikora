import test from 'node:test';
import assert from 'node:assert/strict';
import { isTrustedNexoraMessage, NEXORA_ORIGIN } from '../src/nexora-bridge.ts';

test('accepts bridge messages only from the exact NEXORA origin and iframe window', () => {
  const frame = {};
  assert.equal(isTrustedNexoraMessage(NEXORA_ORIGIN, frame, frame), true);
  assert.equal(isTrustedNexoraMessage('https://example.com', frame, frame), false);
  assert.equal(isTrustedNexoraMessage(NEXORA_ORIGIN, {}, frame), false);
});

import { readFileSync } from 'node:fs';
const component = readFileSync(new URL('../src/NexoraFeature.tsx', import.meta.url), 'utf8');

test('announces NEXORA connection status and exposes a recovery action accessibly', () => {
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /aria-atomic="true"/);
  assert.match(component, /Retry connection/);
  assert.match(component, /NEXORA could not be loaded/);
});
