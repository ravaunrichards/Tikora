import { supabase } from './supabase'

export type TikoraLiveDiagnosticEvent =
  | 'go_live_attempt'
  | 'auth_verified'
  | 'database_room_created'
  | 'database_room_reused'
  | 'live_room_activation_race'
  | 'token_request_started'
  | 'token_received'
  | 'livekit_connect_started'
  | 'livekit_connected'
  | 'livekit_connect_failed'
  | 'camera_published'
  | 'microphone_published'
  | 'camera_capture_failed'
  | 'microphone_capture_failed'
  | 'room_activated'
  | 'room_activation_failed'
  | 'client_disconnect_requested'
  | 'participant_disconnected'
  | 'reconnecting'
  | 'reconnected'
  | 'signal_reconnecting'
  | 'signal_connected'
  | 'connection_quality_changed'
  | 'visibility_hidden'
  | 'session_changed_during_live'
  | 'go_live_failed'

export type TikoraLiveDiagnosticContext = {
  clientSessionId: string
  roomId?: string | null
}

/**
 * Best-effort, privacy-filtered Go Live telemetry. Diagnostics failures must
 * never block authentication, room creation, publishing or disconnect.
 */
export function recordTikoraLiveDiagnostic(
  eventKey: TikoraLiveDiagnosticEvent,
  context: TikoraLiveDiagnosticContext,
  details: Record<string, unknown> = {},
): void {
  if (!supabase || !context.clientSessionId) return
  void supabase.functions.invoke('system-diagnostics', {
    body: {
      action: 'event',
      eventKey,
      clientSessionId: context.clientSessionId,
      roomId: context.roomId ?? null,
      details,
    },
  }).then(({ error }) => {
    if (error && import.meta.env.DEV) {
      console.debug('[Tikora diagnostics] LIVE event was not recorded:', error.message)
    }
  }).catch((error) => {
    if (import.meta.env.DEV) console.debug('[Tikora diagnostics] LIVE event transport failed:', error)
  })
}
