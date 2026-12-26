/**
 * Server-side GameWave role capabilities.
 *
 * The caller must derive these flags from authenticated Supabase membership
 * records. Never accept role/capability flags from the request body.
 */
export function resolveGameWaveAccess({ isHost = false, isCohost = false, isAcceptedGuest = false } = {}) {
  const role = isHost ? 'host' : isCohost ? 'co_host' : isAcceptedGuest ? 'guest' : 'viewer';
  const canOperate = role === 'host' || role === 'co_host';

  return Object.freeze({
    role,
    canJoin: true,
    canSubscribe: true,
    canPublishLiveMedia: role !== 'viewer',
    canStartGame: role === 'host',
    canControlGame: canOperate,
    canInvitePlayers: canOperate,
    canModeratePlayers: canOperate,
    canAssignControllers: role === 'host',
  });
}
