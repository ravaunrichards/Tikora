import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { isPlaceholderCredential } from '../_shared/provider-config.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const API_BASE = 'https://api.render.com/v1'
const TIKORA_REPO = 'https://github.com/ravaunrichards/tikora'
const FAILED_DEPLOY_STATES = new Set(['build_failed', 'deploy_failed', 'update_failed'])

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}
function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
}
function unwrap(value: unknown, key: string): Record<string, any>[] {
  return Array.isArray(value) ? value.map((row) => object(object(row)[key] ?? row)) : []
}
function safeId(value: unknown) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{2,128}$/.test(value)) throw new Error('A valid Render service ID is required.')
  return value
}
function normalizedRepo(value: unknown) {
  return typeof value === 'string' ? value.replace(/\.git$/i, '').replace(/\/$/, '').toLowerCase() : ''
}
async function renderRequest(path: string, apiKey: string, method = 'GET', body?: unknown) {
  const response = await fetch(API_BASE + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + apiKey,
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15000),
  })
  if (response.status === 204) return null
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const messages: Record<number, string> = {
      401: 'Render rejected the configured API key.',
      403: 'Render denied this operation. Check the API key permissions.',
      404: 'Render could not find the requested service or deployment.',
      409: 'Render rejected this operation because the service is in a conflicting state.',
      429: 'Render rate limit reached. Retry after the limit resets.',
    }
    throw new Error(messages[response.status] ?? 'Render request failed with HTTP ' + response.status + '.')
  }
  return payload
}
async function requireSuperAdmin(request: Request) {
  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return { error: 'Authentication required.', status: 401 as const }
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return { error: 'System recovery is not configured in Supabase Edge Function secrets.', status: 503 as const }
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return { error: 'Invalid or expired session.', status: 401 as const }
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: grant, error: grantError } = await admin.from('tikora_admins')
    .select('role').eq('user_id', authData.user.id).maybeSingle()
  if (grantError || grant?.role !== 'super_admin') return { error: 'Super Admin authorization required.', status: 403 as const }
  return { admin, userId: authData.user.id, error: null, status: 200 as const }
}
async function listTikoraServices(apiKey: string) {
  const rows: Record<string, any>[] = []
  let cursor = ''
  for (let page = 0; page < 10; page++) {
    const params = new URLSearchParams({ limit: '100', includePreviews: 'false' })
    if (cursor) params.set('cursor', cursor)
    const payload = await renderRequest('/services?' + params.toString(), apiKey)
    if (!Array.isArray(payload)) break
    rows.push(...unwrap(payload, 'service'))
    const next = payload.length ? object(payload[payload.length - 1]).cursor : ''
    if (!next || payload.length < 100) break
    cursor = String(next)
  }
  return rows.filter((service) => normalizedRepo(service.repo) === TIKORA_REPO)
}
async function latestDeploy(serviceId: string, apiKey: string) {
  const payload = await renderRequest('/services/' + encodeURIComponent(serviceId) + '/deploys?limit=1', apiKey)
  const rows = unwrap(payload, 'deploy')
  return rows[0] ?? null
}
async function probeServiceHealth(service: Record<string, any>) {
  const details = object(service.serviceDetails)
  const urlValue = typeof details.url === 'string' ? details.url : typeof service.url === 'string' ? service.url : ''
  const pathValue = typeof details.healthCheckPath === 'string' ? details.healthCheckPath : typeof service.healthCheckPath === 'string' ? service.healthCheckPath : ''
  if (!urlValue || !pathValue) return { status: 'not_configured', message: 'No service health-check URL and path are configured.' }
  try {
    const base = new URL(urlValue)
    if (base.protocol !== 'https:' || !base.hostname.endsWith('.onrender.com') || !pathValue.startsWith('/') || pathValue.startsWith('//')) {
      return { status: 'not_tested', message: 'The configured health-check target is outside the approved Render service URL scope.' }
    }
    const target = new URL(pathValue, base)
    const response = await fetch(target, { method: 'GET', signal: AbortSignal.timeout(8000), redirect: 'manual' })
    return {
      status: response.ok ? 'passed' : 'failed',
      httpStatus: response.status,
      checkedAt: new Date().toISOString(),
      message: response.ok ? 'Configured service health check responded successfully.' : 'Configured service health check returned HTTP ' + response.status + '.',
    }
  } catch {
    return { status: 'failed', message: 'Configured service health check could not be reached.' }
  }
}
function serviceSummary(service: Record<string, any>, deploy: Record<string, any> | null, healthCheck: Record<string, unknown>) {
  const details = object(service.serviceDetails)
  const suspended = service.suspended === true || String(service.suspended ?? '').toLowerCase() === 'suspended'
  const deployStatus = String(deploy?.status ?? 'unknown').toLowerCase()
  const canResume = suspended
  const canRetryDeploy = !suspended && FAILED_DEPLOY_STATES.has(deployStatus)
  return {
    id: String(service.id ?? ''),
    name: String(service.name ?? service.id ?? 'TIKORA service'),
    type: String(service.type ?? service.serviceType ?? 'unknown'),
    suspended,
    serviceStatus: String(service.suspended ? 'suspended' : service.status ?? 'unknown'),
    url: typeof details.url === 'string' ? details.url : typeof service.url === 'string' ? service.url : null,
    healthCheck,
    latestDeploy: deploy ? {
      id: typeof deploy.id === 'string' ? deploy.id : null,
      status: deployStatus,
      createdAt: deploy.createdAt ?? null,
      commitId: deploy.commit?.id ?? null,
    } : null,
    availableRepairs: [
      ...(canResume ? [{ operation: 'resume_service', label: 'Resume service', approvalRequired: true }] : []),
      ...(canRetryDeploy ? [{ operation: 'retry_failed_deployment', label: 'Retry failed deployment', approvalRequired: true }] : []),
    ],
  }
}
async function audit(admin: any, actorId: string, action: string, details: Record<string, unknown>) {
  const { error } = await admin.from('tikora_admin_audit_log').insert({
    actor_user_id: actorId,
    action: 'system_recovery_' + action,
    details,
  })
  if (error) throw new Error('The Render operation ran, but its administrator audit entry could not be saved. Contact the platform owner.')
}
Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405)
  const auth = await requireSuperAdmin(request)
  if (auth.error) return json({ ok: false, error: auth.error }, auth.status)
  if (!auth.userId) return json({ ok: false, error: 'Authenticated administrator identity is unavailable.' }, 401)
  const actorId = auth.userId
  const apiKey = Deno.env.get('RENDER_API_KEY') ?? ''
  if (isPlaceholderCredential(apiKey)) return json({ ok: false, code: 'render_not_configured', error: 'RENDER_API_KEY is missing or contains a placeholder in the Supabase Edge Function secrets. No repair was attempted.' }, 200)
  let body: Record<string, unknown>
  try {
    const parsed = await request.json()
    body = object(parsed)
  } catch {
    return json({ ok: false, error: 'Invalid JSON request.' }, 400)
  }
  const action = String(body.action ?? 'inspect')
  try {
    if (action === 'inspect') {
      const services = await listTikoraServices(apiKey)
      const result = await Promise.all(services.map(async (service) => {
        const id = String(service.id ?? '')
        const [deploy, healthCheck] = await Promise.all([
          id ? latestDeploy(id, apiKey).catch(() => null) : Promise.resolve(null),
          probeServiceHealth(service),
        ])
        return serviceSummary(service, deploy, healthCheck)
      }))
      return json({
        ok: true,
        checkedAt: new Date().toISOString(),
        scope: 'Only Render services connected to ravaunrichards/Tikora are included.',
        services: result,
        repairableCount: result.reduce((count, service) => count + service.availableRepairs.length, 0),
        safety: 'Inspection is read-only. Repairs are individually approval-gated; credentials, databases and user data are not modified.',
      })
    }
    if (action === 'execute_all') {
      if (body.confirmation !== 'RECOVER_ALL') {
        return json({ ok: false, error: 'Explicit batch confirmation is required. No recovery action was taken.' }, 400)
      }
      const inventory = await listTikoraServices(apiKey)
      const items: Record<string, unknown>[] = []
      let accepted = 0
      let skipped = 0
      let failed = 0
      for (const candidate of inventory.slice(0, 50)) {
        const id = String(candidate.id ?? '')
        if (!id) { skipped++; continue }
        const name = String(candidate.name ?? id)
        try {
          // Re-fetch the service immediately before every operation; batch inventory is not trusted as current state.
          const currentService = object(await renderRequest('/services/' + encodeURIComponent(id), apiKey))
          if (normalizedRepo(currentService.repo) !== TIKORA_REPO) {
            skipped++
            items.push({ serviceId: id, serviceName: name, status: 'skipped', reason: 'Service repository scope changed; no action taken.' })
            continue
          }
          let operation: 'resume_service' | 'retry_failed_deployment' | null = null
          let previousState = String(currentService.status ?? 'unknown')
          if (currentService.suspended === true || String(currentService.suspended ?? '').toLowerCase() === 'suspended') {
            operation = 'resume_service'
            await renderRequest('/services/' + encodeURIComponent(id) + '/resume', apiKey, 'POST')
          } else {
            const deploy = await latestDeploy(id, apiKey)
            previousState = String(deploy?.status ?? 'unknown').toLowerCase()
            if (FAILED_DEPLOY_STATES.has(previousState)) {
              operation = 'retry_failed_deployment'
              await renderRequest('/services/' + encodeURIComponent(id) + '/deploys', apiKey, 'POST', { clearCache: 'do_not_clear' })
            }
          }
          if (!operation) {
            skipped++
            items.push({ serviceId: id, serviceName: name, status: 'skipped', reason: 'No supported safe recovery is indicated by the current Render state.' })
            continue
          }
          await audit(auth.admin, actorId, operation, {
            service_id: id, service_name: name, operation,
            previous_state: previousState, result: 'accepted', batch: true,
          })
          accepted++
          const refreshed = object(await renderRequest('/services/' + encodeURIComponent(id), apiKey).catch(() => ({})))
          const latest = operation === 'retry_failed_deployment' ? await latestDeploy(id, apiKey).catch(() => null) : null
          const healthCheck = await probeServiceHealth(refreshed)
          items.push({
            serviceId: id, serviceName: name, operation, status: 'accepted',
            verification: serviceSummary(refreshed, latest, healthCheck),
            verificationNote: 'Provider accepted the operation. Confirm deployment completion and a passing health check before marking the service recovered.',
          })
        } catch (cause) {
          failed++
          items.push({
            serviceId: id, serviceName: name, status: 'failed',
            error: cause instanceof Error ? cause.message : 'Recovery operation failed.',
          })
        }
      }
      return json({
        ok: true,
        batch: true,
        inspected: inventory.length,
        processed: items.length,
        accepted,
        skipped,
        failed,
        truncated: inventory.length > 50,
        items,
        summary: 'Batch recovery completed. Accepted requests still require successful deployment completion and a passing health check.',
      })
    }
    if (action !== 'execute') return json({ ok: false, error: 'Supported actions are inspect and execute.' }, 400)
    const serviceId = safeId(body.serviceId)
    const operation = String(body.operation ?? '')
    if (body.confirmation !== 'RECOVER') {
      return json({ ok: false, error: 'Explicit confirmation is required. Confirm the recovery operation in the Admin Centre.' }, 400)
    }
    const services = await listTikoraServices(apiKey)
    const service = services.find((item) => String(item.id ?? '') === serviceId)
    if (!service) return json({ ok: false, error: 'That service is not connected to the TIKORA Main Repository. No action was taken.' }, 404)
    const name = String(service.name ?? serviceId)
    let operationResult: Record<string, unknown>
    if (operation === 'resume_service') {
      const suspended = service.suspended === true || String(service.suspended ?? '').toLowerCase() === 'suspended'
      if (!suspended) return json({ ok: false, error: 'The service is not suspended now. Refresh the recovery inventory before taking action.' }, 409)
      await renderRequest('/services/' + encodeURIComponent(serviceId) + '/resume', apiKey, 'POST')
      operationResult = { operation, serviceId, serviceName: name, accepted: true, message: 'Render accepted the resume request.' }
    } else if (operation === 'retry_failed_deployment') {
      const deploy = await latestDeploy(serviceId, apiKey)
      const state = String(deploy?.status ?? 'unknown').toLowerCase()
      if (!FAILED_DEPLOY_STATES.has(state)) {
        return json({ ok: false, error: 'The latest deployment is not in a recognized failed state. No new deployment was triggered.' }, 409)
      }
      const created = await renderRequest('/services/' + encodeURIComponent(serviceId) + '/deploys', apiKey, 'POST', { clearCache: 'do_not_clear' })
      const deployData = object(created)
      operationResult = {
        operation, serviceId, serviceName: name, accepted: true,
        previousDeployStatus: state,
        newDeployId: typeof deployData.id === 'string' ? deployData.id : null,
        message: 'Render accepted a retry using the current configured branch/image and preserved the build cache.',
      }
    } else {
      return json({ ok: false, error: 'Unsupported recovery operation. No action was taken.' }, 400)
    }
    await audit(auth.admin, actorId, operation, {
      service_id: serviceId, service_name: name, operation,
      previous_state: operationResult.previousDeployStatus ?? (service.suspended ? 'suspended' : 'unknown'),
      result: 'accepted',
    })
    const refreshed = await listTikoraServices(apiKey)
    const current = refreshed.find((item) => String(item.id ?? '') === serviceId)
    const latest = await latestDeploy(serviceId, apiKey).catch(() => null)
    const healthCheck = current ? await probeServiceHealth(current) : { status: 'not_tested', message: 'Service was not returned for post-operation verification.' }
    return json({
      ok: true,
      operation: operationResult,
      verification: current ? serviceSummary(current, latest, healthCheck) : null,
      verificationNote: operation === 'resume_service'
        ? 'Resume request accepted. Service readiness still requires a successful health check after Render finishes resuming it.'
        : 'Deployment retry accepted. A successful build and live health check must be confirmed after the deployment completes.',
    })
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'System recovery failed.'
    return json({ ok: false, error: message }, 502)
  }
})
