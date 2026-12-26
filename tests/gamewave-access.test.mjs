import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveGameWaveAccess } from '../supabase/functions/_shared/gamewave-access.mjs';

test('host receives full GameWave room authority', () => {
  assert.deepEqual(resolveGameWaveAccess({ isHost: true }), {
    role: 'host',
    canJoin: true,
    canSubscribe: true,
    canPublishLiveMedia: true,
    canStartGame: true,
    canControlGame: true,
    canInvitePlayers: true,
    canModeratePlayers: true,
    canAssignControllers: true,
  });
});

test('co-host can operate the game but cannot transfer controller ownership', () => {
  const access = resolveGameWaveAccess({ isCohost: true });
  assert.equal(access.role, 'co_host');
  assert.equal(access.canPublishLiveMedia, true);
  assert.equal(access.canControlGame, true);
  assert.equal(access.canInvitePlayers, true);
  assert.equal(access.canModeratePlayers, true);
  assert.equal(access.canStartGame, false);
  assert.equal(access.canAssignControllers, false);
});

test('accepted guest can publish room media but cannot control game administration', () => {
  const access = resolveGameWaveAccess({ isAcceptedGuest: true });
  assert.equal(access.role, 'guest');
  assert.equal(access.canPublishLiveMedia, true);
  assert.equal(access.canSubscribe, true);
  assert.equal(access.canControlGame, false);
  assert.equal(access.canInvitePlayers, false);
  assert.equal(access.canModeratePlayers, false);
  assert.equal(access.canAssignControllers, false);
});

test('viewer is subscribe-only and cannot publish or control', () => {
  const access = resolveGameWaveAccess();
  assert.equal(access.role, 'viewer');
  assert.equal(access.canJoin, true);
  assert.equal(access.canSubscribe, true);
  assert.equal(access.canPublishLiveMedia, false);
  assert.equal(access.canStartGame, false);
  assert.equal(access.canControlGame, false);
  assert.equal(access.canInvitePlayers, false);
  assert.equal(access.canModeratePlayers, false);
  assert.equal(access.canAssignControllers, false);
});

test('authenticated room membership takes precedence over lower roles', () => {
  assert.equal(resolveGameWaveAccess({ isHost: true, isCohost: true, isAcceptedGuest: true }).role, 'host');
  assert.equal(resolveGameWaveAccess({ isCohost: true, isAcceptedGuest: true }).role, 'co_host');
});

test('capability object cannot be mutated by downstream handlers', () => {
  const access = resolveGameWaveAccess({ isAcceptedGuest: true });
  assert.throws(() => { access.canControlGame = true; }, TypeError);
  assert.equal(access.canControlGame, false);
});
