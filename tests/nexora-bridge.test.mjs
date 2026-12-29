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


test('NEXORA exit returns to TIKORA through the trusted bridge without invoking sign-out', () => {
  assert.match(component, /message\?\.type === 'NEXORA_CLOSE_REQUEST'/);
  assert.match(component, /onClose\(\);/);
  assert.match(component, /message\?\.type === 'NEXORA_SIGNOUT_REQUEST'[\s\S]*?onSignOut\(\);/);
});


test('NEXORA immersive requests are accepted only from the trusted iframe and grant fullscreen permission', () => {
  assert.match(component, /message\?\.type === 'NEXORA_FULLSCREEN_REQUEST'/);
  assert.match(component, /setImmersive\(Boolean\(/);
  assert.match(component, /allow="fullscreen; clipboard-read; clipboard-write"/);
  assert.match(component, /allowFullScreen/);
  assert.match(component, /is-immersive/);
});

test('immersive mode keeps a direct return-to-TIKORA control', () => {
  assert.match(component, /Return to TIKORA/);
  assert.match(component, /setImmersive\(false\);[\s\S]*?onClose\(\);/);
});


test('shares only the current short-lived access token with the exact trusted NEXORA origin', () => {
  assert.match(component, /accessToken: session\.access_token/);
  assert.match(component, /const expiresAt = session\.expires_at/);
  assert.match(component, /expiresAt <= Math\.floor\(Date\.now\(\) \/ 1000\)/);
  assert.match(component, /Your TIKORA session has expired/);
  assert.match(component, /NEXORA_SESSION_VERIFIED/);
  assert.match(component, /NEXORA_SESSION_REJECTED/);
  assert.match(component, /message\.userId === session\.user\.id/);
  assert.match(component, /TIKORA session expired/);
  assert.match(component, /if \(frameLoaded\) sendSession\(\)/);
  assert.doesNotMatch(component, /if \(ready\) sendSession\(\)/);
  assert.doesNotMatch(component, /refreshToken: session\.refresh_token/);
  assert.match(component, /target\.postMessage\([\s\S]*?NEXORA_ORIGIN/);
});
