import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.120.1'
import { RoomServiceClient } from 'npm:livekit-server-sdk@2.21.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const LIVE_EVENT_KEYS = new Set([
  'go_live_attempt', 'auth_verified', 'database_room_created', 'database_room_reused', 'live_room_activation_race',
  'token_request_started', 'token_received', 'livekit_connect_started',
  'livekit_connected', 'livekit_connect_failed', 'camera_published',
  'microphone_published', 'camera_capture_failed', 'microphone_capture_failed',
  'room_activated', 'room_activation_failed', 'client_disconnect_requested',
  'participant_disconnected', 'reconnecting', 'reconnected',
  'signal_reconnecting', 'signal_connected', 'connection_quality_changed',
  'visibility_hidden', 'session_changed_during_live', 'go_live_failed',
  'root_render_failed', 'live_screen_render_failed',
])

type DiagnosticsSupabaseClient = SupabaseClient<any>

type CheckStatus = 'passed' | 'warning' | 'failed' | 'not_tested'
type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical'
type Check = {
  key: string
  component: string
  status: CheckStatus
  severity: Severity
  durationMs: number
  message: string
  evidence: Record<string, unknown>
  recommendedAction?: string
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

function safeText(value: unknown, max = 96): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = value.replace(/[\r\n\t]/g, ' ').trim()
  return text ? text.slice(0, max) : undefined
}

function safeDiagnosticText(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = value
    .replace(/[\r\n\t]/g, ' ')
    .replace(/Bearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}(?:\.[A-Za-z0-9_-]{8,})?\b/g, '[REDACTED_JWT]')
    .replace(/([?&](?:access_token|refresh_token|token|api[_-]?key|secret|password|code)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/\b(?:sb_secret|sk_live|sk_test|rk_live|rk_test)_[A-Za-z0-9_-]{8,}\b/gi, '[REDACTED_KEY]')
    .trim()
  return text ? text.slice(0, max) : undefined
}

function sanitizeEventDetails(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const raw = value as Record<string, unknown>
  const result: Record<string, unknown> = {}
  for (const key of ['stage', 'errorName', 'errorCode', 'disconnectReason', 'platform', 'browser', 'connectionQuality', 'effectiveType']) {
    const v = safeDiagnosticText(raw[key], 80)
    if (v) result[key] = v
  }
  for (const key of ['screen', 'pathname', 'message', 'appVersion']) {
    const v = safeDiagnosticText(raw[key], key === 'message' ? 500 : 160)
    if (v) result[key] = v
  }
  for (const key of ['stack', 'componentStack']) {
    const v = safeDiagnosticText(raw[key], 4000)
    if (v) result[key] = v
  }
  for (const key of ['cameraPublished', 'microphonePublished', 'userInitiated', 'pageVisible', 'audioOnly', 'online']) {
    if (typeof raw[key] === 'boolean') result[key] = raw[key]
  }
  if (typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs)) {
    result.durationMs = Math.max(0, Math.min(600000, Math.round(raw.durationMs)))
  }
  return result
}

function recommendation(checkKey: string): { actionKey: string; title: string; rationale: string; rollback: string } {
  const actions: Record<string, { actionKey: string; title: string; rationale: string; rollback: string }> = {
    supabase_database: {
      actionKey: 'inspect_database_connectivity',
      title: 'Inspect Supabase database connectivity',
      rationale: 'Review the database query result, migration state and Supabase logs before changing schema or access policies.',
      rollback: 'Read-only verification only. No database changes are executed by this plan.',
    },
    livekit_control_plane: {
      actionKey: 'inspect_livekit_project_configuration',
      title: 'Inspect LiveKit project configuration',
      rationale: 'Compare the configured URL and API key project pairing, then review the provider response. Do not rotate credentials unless the project owner authorizes it.',
      rollback: 'No credential, project or provider setting is changed by this plan.',
    },
    live_room_consistency: {
      actionKey: 'review_live_room_reconciliation',
      title: 'Review LIVE room/provider consistency',
      rationale: 'Inspect the age of rooms missing from LiveKit and the cleanup logs. Preserve the five-minute host reconnect grace period.',
      rollback: 'No LIVE room is ended or deleted by this plan.',
    },
    render_api_and_health: {
      actionKey: 'inspect_render_services_and_health',
      title: 'Inspect Render service health',
      rationale: 'Review the specific service health-check response and most recent deploy before any restart or rollback.',
      rollback: 'No Render service is restarted, suspended or rolled back by this plan.',
    },
    livekit_client_disconnects: {
      actionKey: 'review_livekit_client_lifecycle',
      title: 'Review Go Live client disconnect evidence',
      rationale: 'Correlate the exact client attempt, disconnect event and page/session lifecycle before changing LiveKit or browser settings.',
      rollback: 'No client session or room state is modified by this plan.',
    },
  }
  return actions[checkKey] ?? {
    actionKey: 'manual_investigation',
    title: 'Investigate diagnostic finding',
    rationale: 'Review the captured evidence and identify the root cause before proposing a repair.',
    rollback: 'No system configuration or data is modified by this plan.',
  }
}

async function requireUser(request: Request, supabaseUrl: string, anonKey: string) {
  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return { error: 'Authentication required.', status: 401 as const }
  const client = createClient<any>(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.getUser()
  if (error || !data.user) return { error: 'Invalid or expired session.', status: 401 as const }
  return { user: data.user, client }
}

async function requireSuperAdmin(admin: DiagnosticsSupabaseClient, userId: string) {
  const { data, error } = await admin.from('tikora_admins')
    .select('role')
    .eq('user_id', userId)
    .maybeSingle()
  return !error && data?.role === 'super_admin'
}

function constantTimeEquals(left: string, right: string): boolean {
  if (!right) return false
  const leftBytes = new TextEncoder().encode(left)
  const rightBytes = new TextEncoder().encode(right)
  let difference = leftBytes.length ^ rightBytes.length
  const length = Math.max(leftBytes.length, rightBytes.length)
  for (let index = 0; index < length; index++) {
    difference |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0)
  }
  return difference === 0
}

async function checkSupabaseDatabase(admin: DiagnosticsSupabaseClient): Promise<Check> {
  const started = Date.now()
  const { count, error } = await admin.from('live_rooms')
    .select('id', { count: 'exact', head: true })
  return {
    key: 'supabase_database',
    component: 'Supabase',
    status: error ? 'failed' : 'passed',
    severity: error ? 'critical' : 'info',
    durationMs: Date.now() - started,
    message: error ? 'The service-role database query failed.' : 'Supabase database query succeeded.',
    evidence: error ? { code: safeText(error.code), hint: safeText(error.hint, 160) } : { liveRoomRows: count ?? 0 },
    recommendedAction: error ? recommendation('supabase_database').rationale : undefined,
  }
}

async function checkLiveKitControlPlane(): Promise<{ check: Check; roomNames: Set<string> | null }> {
  const started = Date.now()
  const url = Deno.env.get('LIVEKIT_URL') ?? ''
  const key = Deno.env.get('LIVEKIT_API_KEY') ?? ''
  const secret = Deno.env.get('LIVEKIT_API_SECRET') ?? ''
  if (!url || !key || !secret) {
    return {
      check: {
        key: 'livekit_control_plane', component: 'LiveKit', status: 'warning', severity: 'high',
        durationMs: Date.now() - started,
        message: 'One or more LiveKit server settings are missing. Secret values are never displayed.',
        evidence: { urlConfigured: Boolean(url), apiKeyConfigured: Boolean(key), apiSecretConfigured: Boolean(secret) },
        recommendedAction: recommendation('livekit_control_plane').rationale,
      },
      roomNames: null,
    }
  }
  try {
    const endpoint = new URL(url.trim())
    if (endpoint.protocol === 'wss:') endpoint.protocol = 'https:'
    else if (endpoint.protocol === 'ws:') endpoint.protocol = 'http:'
    if (endpoint.protocol !== 'https:' && endpoint.hostname !== 'localhost') throw new Error('LiveKit endpoint does not use secure transport.')
    const rooms = await new RoomServiceClient(endpoint.toString().replace(/\/$/, ''), key, secret).listRooms()
    const roomNames = new Set((rooms ?? []).map((room) => room.name))
    return {
      check: {
        key: 'livekit_control_plane', component: 'LiveKit', status: 'passed', severity: 'info',
        durationMs: Date.now() - started,
        message: 'LiveKit server API authentication and room inventory succeeded. Browser WebSocket publishing is tested separately by the client lifecycle telemetry.',
        evidence: { roomCount: roomNames.size, scope: 'server_api_only' },
      },
      roomNames,
    }
  } catch {
    return {
      check: {
        key: 'livekit_control_plane', component: 'LiveKit', status: 'failed', severity: 'critical',
        durationMs: Date.now() - started,
        message: 'LiveKit server API verification failed. The underlying secret values are not recorded.',
        evidence: { urlConfigured: true, apiKeyConfigured: true, apiSecretConfigured: true },
        recommendedAction: recommendation('livekit_control_plane').rationale,
      },
      roomNames: null,
    }
  }
}

async function checkLiveRoomConsistency(
  admin: DiagnosticsSupabaseClient,
  roomNames: Set<string> | null,
): Promise<Check> {
  const started = Date.now()
  if (!roomNames) {
    return {
      key: 'live_room_consistency', component: 'LIVE', status: 'not_tested', severity: 'info',
      durationMs: Date.now() - started,
      message: 'Not tested because LiveKit room inventory was unavailable.',
      evidence: {},
    }
  }
  const { data, error } = await admin.from('live_rooms')
    .select('room_name, created_at, started_at, last_host_seen_at')
    .eq('status', 'live')
    .order('created_at', { ascending: true })
    .limit(200)
  if (error) {
    return {
      key: 'live_room_consistency', component: 'LIVE', status: 'failed', severity: 'high',
      durationMs: Date.now() - started,
      message: 'Could not read active Tikora LIVE room records.',
      evidence: { code: safeText(error.code) },
      recommendedAction: recommendation('live_room_consistency').rationale,
    }
  }
  const now = Date.now()
  const missing = (data ?? []).filter((room) => !roomNames.has(room.room_name))
  const olderThanReconnectGrace = missing.filter((room) => {
    const reference = room.last_host_seen_at ?? room.started_at ?? room.created_at
    return now - new Date(reference).getTime() >= 10 * 60 * 1000
  }).length
  return {
    key: 'live_room_consistency',
    component: 'LIVE',
    status: olderThanReconnectGrace > 0 ? 'warning' : 'passed',
    severity: olderThanReconnectGrace > 0 ? 'medium' : 'info',
    durationMs: Date.now() - started,
    message: olderThanReconnectGrace > 0
      ? 'Some database LIVE rooms remain absent from the LiveKit inventory beyond the ten-minute host reconnect grace. Review provider state; no rooms were modified.'
      : missing.length
        ? 'Some database LIVE rooms are absent from the LiveKit inventory but remain within the ten-minute host reconnect grace. No incident is opened for this temporary window.'
        : 'All database LIVE rooms in the checked sample exist in the LiveKit inventory.',
    evidence: {
      databaseLiveRoomsChecked: data?.length ?? 0,
      providerRooms: roomNames.size,
      missingFromProvider: missing.length,
      missingOlderThanTenMinuteGrace: olderThanReconnectGrace,
      sampleLimit: 200,
    },
    recommendedAction: olderThanReconnectGrace > 0 ? recommendation('live_room_consistency').rationale : undefined,
  }
}

async function checkRenderServices(): Promise<Check> {
  const started = Date.now()
  const apiKey = Deno.env.get('RENDER_API_KEY') ?? ''
  if (!apiKey) {
    return {
      key: 'render_api_and_health', component: 'Render', status: 'warning', severity: 'medium',
      durationMs: Date.now() - started,
      message: 'Render API verification was not run because RENDER_API_KEY is not configured in this Edge Function environment.',
      evidence: { apiKeyConfigured: false },
      recommendedAction: recommendation('render_api_and_health').rationale,
    }
  }
  try {
    const response = await fetch('https://api.render.com/v1/services?limit=100&includePreviews=false', {
      headers: { Authorization: 'Bearer ' + apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) {
      return {
        key: 'render_api_and_health', component: 'Render', status: 'failed', severity: response.status === 401 ? 'critical' : 'high',
        durationMs: Date.now() - started,
        message: 'Render API verification returned HTTP ' + response.status + '.',
        evidence: { httpStatus: response.status },
        recommendedAction: recommendation('render_api_and_health').rationale,
      }
    }
    const payload = await response.json()
    const rows = (Array.isArray(payload) ? payload : Array.isArray(payload?.services) ? payload.services : []) as Record<string, unknown>[]
    const services: Record<string, unknown>[] = rows.map((item: Record<string, unknown>) => (item.service && typeof item.service === 'object' ? item.service : item) as Record<string, unknown>)
    const normalizedRepo = (value: unknown) => typeof value === 'string' ? value.replace(/\.git$/i, '').replace(/\/$/, '').toLowerCase() : ''
    const tikoraRepo = 'https://github.com/ravaunrichards/tikora'
    const tikoraServices = services.filter((service: Record<string, unknown>) => normalizedRepo(service.repo) === tikoraRepo)
    const suspended = tikoraServices.filter((service: Record<string, unknown>) => service.suspended === true || service.suspended === 'suspended').length
    const healthPaths = tikoraServices.map((service: Record<string, unknown>) => {
      const details = (service.serviceDetails && typeof service.serviceDetails === 'object' ? service.serviceDetails : {}) as Record<string, unknown>
      const urlValue = typeof details.url === 'string' ? details.url : typeof service.url === 'string' ? service.url : ''
      const pathValue = typeof details.healthCheckPath === 'string' ? details.healthCheckPath : typeof service.healthCheckPath === 'string' ? service.healthCheckPath : ''
      try {
        const base = new URL(urlValue)
        if (base.protocol !== 'https:' || !base.hostname.endsWith('.onrender.com')) return null
        if (!pathValue.startsWith('/') || pathValue.startsWith('//')) return null
        return { urlValue, pathValue }
      } catch {
        return null
      }
    }).filter((item: { urlValue: string; pathValue: string } | null): item is { urlValue: string; pathValue: string } => item !== null)
    let healthChecksPassed = 0
    let healthChecksFailed = 0
    for (const item of healthPaths) {
      try {
        const base = new URL(item.urlValue)
        const probe = new URL(item.pathValue, base)
        const result = await fetch(probe, { method: 'GET', signal: AbortSignal.timeout(8000), redirect: 'manual' })
        if (result.ok) healthChecksPassed++
        else healthChecksFailed++
      } catch {
        healthChecksFailed++
      }
    }
    const scopeUnavailable = tikoraServices.length === 0 || healthPaths.length === 0
    const failed = suspended > 0 || healthChecksFailed > 0
    const needsReview = failed || scopeUnavailable
    return {
      key: 'render_api_and_health', component: 'Render',
      status: failed ? 'warning' : scopeUnavailable ? 'not_tested' : 'passed',
      severity: failed ? 'medium' : 'info',
      durationMs: Date.now() - started,
      message: failed
        ? 'Render API authenticated, but at least one TIKORA service is suspended or a configured health-check path failed.'
        : scopeUnavailable
          ? 'Render API authenticated, but no TIKORA service with a valid configured health-check path was available to probe; service health is not verified.'
          : 'Render API authentication succeeded and the configured health-check paths for TIKORA repository services responded successfully.',
      evidence: {
        servicesReturned: services.length,
        tikoraRepositoryServices: tikoraServices.length,
        suspendedTikoraServices: suspended,
        configuredHealthChecks: healthPaths.length,
        healthChecksPassed,
        healthChecksFailed,
        scope: 'ravaunrichards/Tikora repository services only',
      },
      recommendedAction: needsReview ? recommendation('render_api_and_health').rationale : undefined,
    }
  } catch {
    return {
      key: 'render_api_and_health', component: 'Render', status: 'failed', severity: 'high',
      durationMs: Date.now() - started,
      message: 'Render API could not be reached or its response could not be processed.',
      evidence: {},
      recommendedAction: recommendation('render_api_and_health').rationale,
    }
  }
}

async function checkRecentLiveClientEvents(admin: DiagnosticsSupabaseClient): Promise<Check> {
  const started = Date.now()
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString()
  const { data, error } = await admin.from('tikora_live_diagnostic_events')
    .select('client_session_id, event_key, details, occurred_at')
    .gte('occurred_at', since)
    .in('event_key', ['participant_disconnected', 'client_disconnect_requested', 'visibility_hidden', 'go_live_failed'])
    .order('occurred_at', { ascending: false })
    .limit(200)
  if (error) {
    return {
      key: 'livekit_client_disconnects', component: 'LIVE client', status: 'not_tested', severity: 'info',
      durationMs: Date.now() - started,
      message: 'Client lifecycle telemetry is not available yet. Deploy the application and migration before relying on this check.',
      evidence: { code: safeText(error.code) },
    }
  }
  const rows = data ?? []
  if (!rows.length) {
    return {
      key: 'livekit_client_disconnects', component: 'LIVE client', status: 'not_tested', severity: 'info',
      durationMs: Date.now() - started,
      message: 'No instrumented Go Live attempts were recorded in the last 30 minutes. Run the current instrumented app before treating this as a pass.',
      evidence: { lookbackMinutes: 30 },
    }
  }
  const requested = rows.filter((row) => row.event_key === 'client_disconnect_requested')
  const hidden = rows.filter((row) => row.event_key === 'visibility_hidden')
  const disconnected = rows.filter((row) => row.event_key === 'participant_disconnected')
  const goLiveFailures = rows.filter((row) => row.event_key === 'go_live_failed').length
  const wasExpectedTransition = (row: (typeof rows)[number]) => {
    const at = new Date(row.occurred_at).getTime()
    return [...requested, ...hidden].some((event) =>
      event.client_session_id === row.client_session_id &&
      Math.abs(new Date(event.occurred_at).getTime() - at) <= 10000
    )
  }
  const explainedDisconnects = disconnected.filter(wasExpectedTransition).length
  const unexplainedDisconnects = disconnected.length - explainedDisconnects
  const clientInitiated = disconnected.filter((row) => (row.details as Record<string, unknown>)?.disconnectReason === 'CLIENT_INITIATED').length
  const noteworthy = goLiveFailures > 0 || unexplainedDisconnects > 0
  return {
    key: 'livekit_client_disconnects', component: 'LIVE client',
    status: noteworthy ? 'warning' : 'passed',
    severity: noteworthy ? 'medium' : 'info',
    durationMs: Date.now() - started,
    message: noteworthy
      ? 'Go Live failures or disconnects without a nearby app-exit/page-hidden event were recorded. Inspect the correlated client attempt timeline.'
      : 'Recent client disconnects were correlated with explicit app exits or page visibility changes; no unexplained disconnect or Go Live failure was found.',
    evidence: {
      eventCount: rows.length,
      requestedDisconnects: requested.length,
      pageHiddenEvents: hidden.length,
      observedDisconnects: disconnected.length,
      explainedDisconnects,
      unexplainedDisconnects,
      clientInitiatedDisconnects: clientInitiated,
      goLiveFailures,
      lookbackMinutes: 30,
    },
    recommendedAction: noteworthy ? recommendation('livekit_client_disconnects').rationale : undefined,
  }
}

async function upsertIncidents(
  admin: DiagnosticsSupabaseClient,
  runId: string,
  userId: string | null,
  checks: Check[],
) {
  const incidents: Record<string, unknown>[] = []
  const plans: Record<string, unknown>[] = []
  for (const check of checks) {
    const fingerprint = check.component.toLowerCase().replace(/[^a-z0-9]+/g, '_') + ':' + check.key
    if (check.status === 'failed' || check.status === 'warning') {
      const { data: existing } = await admin.from('tikora_system_incidents')
        .select('id, occurrence_count, status')
        .eq('fingerprint', fingerprint)
        .maybeSingle()
      const values = {
        fingerprint,
        component: check.component,
        check_key: check.key,
        severity: check.severity,
        status: existing?.status === 'acknowledged' ? 'acknowledged' : 'open',
        title: check.component + ' · ' + check.key.replaceAll('_', ' '),
        latest_message: check.message,
        occurrence_count: (existing?.occurrence_count ?? 0) + 1,
        last_seen_at: new Date().toISOString(),
        last_run_id: runId,
        resolved_at: null,
        resolution_summary: null,
        metadata: check.evidence,
        updated_at: new Date().toISOString(),
      }
      const { data: incident, error } = await admin.from('tikora_system_incidents')
        .upsert(values, { onConflict: 'fingerprint' })
        .select('id, fingerprint, title, severity, status, occurrence_count')
        .single()
      if (error || !incident) continue
      incidents.push(incident)
      const existingPlan = await admin.from('tikora_system_repair_plans')
        .select('id')
        .eq('incident_id', incident.id)
        .in('approval_status', ['pending', 'approved'])
        .maybeSingle()
      if (!existingPlan.data) {
        const proposal = recommendation(check.key)
        const { data: plan } = await admin.from('tikora_system_repair_plans').insert({
          incident_id: incident.id,
          run_id: runId,
          action_key: proposal.actionKey,
          title: proposal.title,
          rationale: check.recommendedAction ?? proposal.rationale,
          risk_level: check.severity === 'critical' ? 'critical' : check.severity === 'high' ? 'high' : 'medium',
          requires_approval: true,
          approval_status: 'pending',
          execution_status: 'not_implemented',
          rollback_plan: proposal.rollback,
          proposed_by: userId,
        }).select('id, incident_id, title, risk_level, requires_approval, approval_status, execution_status').single()
        if (plan) {
          plans.push(plan)
          await admin.from('tikora_system_repair_events').insert({
            plan_id: plan.id,
            actor_id: userId,
            event_type: 'proposed',
            notes: 'Approval-gated repair proposal created by the system diagnostics runner.',
            result: { runId, checkKey: check.key, actionKey: proposal.actionKey },
          })
        }
      }
    } else if (check.status === 'passed') {
      await admin.from('tikora_system_incidents').update({
        status: 'resolved',
        resolved_at: new Date().toISOString(),
        resolution_summary: 'Automatically marked recovered after a passing diagnostic check. No infrastructure or data repair was executed.',
        updated_at: new Date().toISOString(),
      }).eq('fingerprint', fingerprint).in('status', ['open', 'acknowledged'])
    }
  }
  return { incidents, plans }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json({ error: 'System diagnostics are not configured.' }, 503)

  const authorization = request.headers.get('Authorization') ?? ''
  let authenticatedUser: { user: { id: string }; client: DiagnosticsSupabaseClient } | null = null
  if (authorization.startsWith('Bearer ')) {
    const auth = await requireUser(request, supabaseUrl, anonKey)
    if ('error' in auth) return json({ error: auth.error }, auth.status)
    authenticatedUser = auth
  }

  const admin = createClient<any>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  let body: Record<string, unknown>
  try { body = await request.json() } catch { return json({ error: 'Invalid JSON body.' }, 400) }
  const action = body.action

  if (action === 'render_error') {
    if (!authenticatedUser) return json({ error: 'Authentication required for render-error telemetry.' }, 401)
    const eventKey = typeof body.eventKey === 'string' ? body.eventKey : ''
    const clientSessionId = typeof body.clientSessionId === 'string' ? body.clientSessionId : ''
    const allowedRenderEvents = new Set(['root_render_failed', 'live_screen_render_failed'])
    if (!allowedRenderEvents.has(eventKey)) return json({ error: 'Unsupported render-error event.' }, 400)
    if (!uuidPattern.test(clientSessionId)) return json({ error: 'A valid client session ID is required.' }, 400)

    // Keep this allowance independent from high-volume network-quality events.
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    const [sessionLimit, actorLimit] = await Promise.all([
      admin.from('tikora_live_diagnostic_events')
        .select('id', { count: 'exact', head: true })
        .eq('client_session_id', clientSessionId)
        .in('event_key', ['root_render_failed', 'live_screen_render_failed']),
      admin.from('tikora_live_diagnostic_events')
        .select('id', { count: 'exact', head: true })
        .eq('actor_id', authenticatedUser.user.id)
        .gte('occurred_at', tenMinutesAgo)
        .in('event_key', ['root_render_failed', 'live_screen_render_failed']),
    ])
    if (sessionLimit.error || actorLimit.error) return json({ error: 'Render diagnostic rate limit could not be checked.' }, 503)
    if ((sessionLimit.count ?? 0) >= 3 || (actorLimit.count ?? 0) >= 5) {
      return json({ error: 'Render diagnostic rate limit reached.' }, 429)
    }

    const { error } = await admin.from('tikora_live_diagnostic_events').insert({
      actor_id: authenticatedUser.user.id,
      client_session_id: clientSessionId,
      room_id: null,
      event_key: eventKey,
      details: sanitizeEventDetails(body.details),
    })
    if (error) return json({ error: 'Could not store the render diagnostic event.' }, 503)
    return json({ accepted: true })
  }

  if (action === 'event') {
    if (!authenticatedUser) return json({ error: 'Authentication required for LIVE event telemetry.' }, 401)
    const eventKey = typeof body.eventKey === 'string' ? body.eventKey : ''
    const clientSessionId = typeof body.clientSessionId === 'string' ? body.clientSessionId : ''
    const roomId = typeof body.roomId === 'string' ? body.roomId : ''
    if (!LIVE_EVENT_KEYS.has(eventKey)) return json({ error: 'Unsupported LIVE diagnostic event.' }, 400)
    if (!uuidPattern.test(clientSessionId)) return json({ error: 'A valid client session ID is required.' }, 400)
    if (roomId && !uuidPattern.test(roomId)) return json({ error: 'Invalid room ID.' }, 400)
    if (roomId) {
      const { data: room, error: roomError } = await admin.from('live_rooms')
        .select('host_id')
        .eq('id', roomId)
        .maybeSingle()
      if (roomError) return json({ error: 'LIVE room ownership could not be verified.' }, 503)
      if (!room || room.host_id !== authenticatedUser.user.id) return json({ error: 'LIVE diagnostic room is not owned by this account.' }, 403)
    }
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    const [sessionLimit, actorLimit] = await Promise.all([
      admin.from('tikora_live_diagnostic_events').select('id', { count: 'exact', head: true }).eq('client_session_id', clientSessionId),
      admin.from('tikora_live_diagnostic_events').select('id', { count: 'exact', head: true }).eq('actor_id', authenticatedUser.user.id).gte('occurred_at', tenMinutesAgo),
    ])
    if (sessionLimit.error || actorLimit.error) return json({ error: 'Client diagnostic rate limit could not be checked.' }, 503)
    if ((sessionLimit.count ?? 0) >= 40 || (actorLimit.count ?? 0) >= 300) {
      return json({ error: 'Too many diagnostic events. Try again later.' }, 429)
    }
    const { error } = await admin.from('tikora_live_diagnostic_events').insert({
      actor_id: authenticatedUser.user.id,
      client_session_id: clientSessionId,
      room_id: roomId || null,
      event_key: eventKey,
      details: sanitizeEventDetails(body.details),
    })
    if (error) return json({ error: 'Could not store the LIVE diagnostic event.' }, 503)
    return json({ accepted: true })
  }

  if (action !== 'run' && action !== 'incidents') return json({ error: 'Action must be run, incidents or event.' }, 400)
  const scheduledToken = Deno.env.get('TIKORA_DIAGNOSTICS_CRON_TOKEN') ?? ''
  const suppliedScheduledToken = request.headers.get('x-tikora-diagnostics-token') ?? ''
  const scheduledRun = action === 'run' && constantTimeEquals(suppliedScheduledToken, scheduledToken)

  if (authenticatedUser) {
    const isSuperAdmin = await requireSuperAdmin(admin, authenticatedUser.user.id)
    if (!isSuperAdmin) return json({ error: 'Super Admin authorization required.' }, 403)
  } else if (!scheduledRun) {
    return json({ error: 'Super Admin session or valid scheduled diagnostics token required.' }, 401)
  }

  if (action === 'incidents' && !authenticatedUser) {
    return json({ error: 'Incident details require a Super Admin session.' }, 403)
  }

  if (action === 'incidents') {
    const [{ data: incidents }, { data: plans }, { data: events }, { data: runs }, { data: repairEvents }] = await Promise.all([
      admin.from('tikora_system_incidents').select('*').in('status', ['open', 'acknowledged']).order('last_seen_at', { ascending: false }).limit(50),
      admin.from('tikora_system_repair_plans').select('*').in('approval_status', ['pending', 'approved']).order('created_at', { ascending: false }).limit(50),
      admin.from('tikora_live_diagnostic_events').select('id, actor_id, client_session_id, room_id, event_key, details, occurred_at').order('occurred_at', { ascending: false }).limit(100),
      admin.from('tikora_system_diagnostic_runs').select('*').order('started_at', { ascending: false }).limit(20),
      admin.from('tikora_system_repair_events').select('*').order('created_at', { ascending: false }).limit(100),
    ])
    return json({ incidents: incidents ?? [], repairPlans: plans ?? [], liveEvents: events ?? [], recentRuns: runs ?? [], repairEvents: repairEvents ?? [] })
  }

  const { data: run, error: runError } = await admin.from('tikora_system_diagnostic_runs')
    .insert({ initiated_by: authenticatedUser?.user.id ?? null, trigger_type: scheduledRun ? 'scheduled' : 'manual', status: 'running' })
    .select('id')
    .single()
  if (runError || !run) return json({ error: 'Could not create a diagnostic run. Apply the system diagnostics migration first.' }, 503)

  const databaseCheck = await checkSupabaseDatabase(admin)
  const [livekitResult, renderCheck, clientCheck] = await Promise.all([
    checkLiveKitControlPlane(),
    checkRenderServices(),
    checkRecentLiveClientEvents(admin),
  ])
  const roomConsistency = await checkLiveRoomConsistency(admin, livekitResult.roomNames)
  const checks = [databaseCheck, livekitResult.check, roomConsistency, renderCheck, clientCheck]

  const { error: checksError } = await admin.from('tikora_system_diagnostic_checks').insert(
    checks.map((check) => ({
      run_id: run.id,
      check_key: check.key,
      component: check.component,
      status: check.status,
      severity: check.severity,
      duration_ms: check.durationMs,
      message: check.message,
      evidence: check.evidence,
      recommended_action: check.recommendedAction ?? null,
    })),
  )
  if (checksError) {
    await admin.from('tikora_system_diagnostic_runs').update({ status: 'failed', completed_at: new Date().toISOString() }).eq('id', run.id)
    return json({ error: 'Diagnostic checks ran, but their evidence could not be saved.' }, 503)
  }

  const passed = checks.filter((check) => check.status === 'passed').length
  const warning = checks.filter((check) => check.status === 'warning').length
  const failed = checks.filter((check) => check.status === 'failed').length
  const notTested = checks.filter((check) => check.status === 'not_tested').length
  const status = failed ? 'degraded' : 'completed'
  const summary = { checkCount: checks.length, passed, warning, failed, notTested }
  await admin.from('tikora_system_diagnostic_runs').update({
    status,
    completed_at: new Date().toISOString(),
    check_count: checks.length,
    passed_count: passed,
    warning_count: warning,
    failed_count: failed,
    summary,
  }).eq('id', run.id)

  const ledger = await upsertIncidents(admin, run.id, authenticatedUser?.user.id ?? null, checks)
  return json({
    runId: run.id,
    status,
    summary,
    checks,
    incidents: ledger.incidents,
    repairPlans: ledger.plans,
    safety: {
      readOnly: true,
      repairsExecuted: 0,
      approvalRequiredForAllProposedRepairs: true,
      triggerType: scheduledRun ? 'scheduled' : 'manual',
      note: 'This release collects diagnostics and proposes repair plans. It does not restart services, rotate secrets, modify production data, run migrations or execute repair plans.',
    },
  })
})
