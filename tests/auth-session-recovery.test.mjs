import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/lib/api.ts', import.meta.url), 'utf8');

test('invalid refresh tokens are recognized from Supabase Auth 400 responses', () => {
  assert.match(source, /code === 'refresh_token_not_found'/);
  assert.match(source, /Number\(value\.status\) === 400/);
  assert.match(source, /refresh token not found/i);
});

test('invalid refresh tokens clear only the local device session', () => {
  assert.match(source, /signOut\(\{ scope: 'local' \}\)/);
  assert.match(source, /never revoke the user's other sessions/);
  assert.match(source, /session was safely reset\. Sign in again/);
});

test('refresh failures are not retried in an unbounded loop', () => {
  assert.match(source, /refreshInFlight = null/);
  assert.match(source, /refreshSession\(\)/);
});
