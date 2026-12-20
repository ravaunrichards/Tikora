import { createClient } from 'npm:@supabase/supabase-js@2.120.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const API_BASE = 'https://api.render.com/v1'
const secretField = /(password|secret|token|credential|connection.?string|private.?key|database.?url|api.?key|value)/i

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}
function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}
function requiredString(value: unknown, field: string, max = 256) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(field + ' is required.')
  return value.trim()
}
function renderId(value: unknown, field: string) {
  const id = requiredString(value, field, 128)
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{1,127}$/.test(id)) throw new Error(field + ' is invalid.')
  return id
}
function envKey(value: unknown) {
  const key = requiredString(value, 'Environment variable name', 128)
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) throw new Error('Use a valid environment variable name.')
  return key
}
function redact(value: unknown, key = ''): unknown {
  if (secretField.test(key)) return value === null || value === undefined || value === '' ? null : '[REDACTED]'
  if (Array.isArray(value)) return value.map(entry => redact(entry))
  if (!value || typeof value !== 'object') return value
  const result: Record<string, unknown> = {}
  for (const [name, entry] of Object.entries(value as Record<string, unknown>)) result[name] = redact(entry, name)
  return result
}
function unwrapList(value: unknown, property: string) {
  if (!Array.isArray(value)) return []
  return value.map(entry => {
    const item = asObject(entry)
    return item[property] ?? entry
  })
}
function query(params: Record<string, string | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== '') search.set(key, value)
  const result = search.toString()
  return result ? '?' + result : ''
}
const renderKey = Deno.env.get('RENDER_API_KEY') ?? ''
const renderWorkspaceId = Deno.env.get('RENDER_WORKSPACE_ID') ?? ''
const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const admin = supabaseUrl && serviceRoleKey
  ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null

async function renderApi(path: string, method = 'GET', body?: unknown, apiKeyOverride?: string) {
  const apiKey = apiKeyOverride || renderKey
  if (!apiKey) {
    const error = new Error('Add RENDER_API_KEY to Tikora Supabase Edge Function secrets to connect Render.') as Error & { code?: string }
    error.code = 'render_not_configured'
    throw error
  }
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('..')) throw new Error('Invalid internal Render API path.')
  const response = await fetch(API_BASE + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + apiKey,
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (response.status === 204) return null
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    const messages: Record<number, string> = {
      401: 'Render rejected the API key. Check whether it is valid, active and belongs to the selected workspace.',
      403: 'Render denied this action. The API key may be missing the required permission or resource scope.',
      404: 'Render could not find the requested resource.',
      409: 'Render rejected this change because the resource is in a conflicting state.',
      429: 'Render API rate limit reached. Wait before refreshing or retrying.',
    }
    const error = new Error(messages[response.status] ?? ('Render API request failed (HTTP ' + response.status + ').')) as Error & { code?: string; status?: number }
    error.code = 'render_api_error'
    error.status = response.status
    throw error
  }
  return result
}
async function audit(actorId: string, action: string, details: Record<string, unknown>) {
  if (!admin) throw new Error('Tikora audit service is not configured.')
  const { error } = await admin.from('tikora_admin_audit_log').insert({
    actor_user_id: actorId,
    action: 'render_' + action,
    details,
  })
  if (error) throw new Error('The Render operation completed, but Tikora could not save its audit record. Contact a platform owner.')
}
function workspaceQuery() {
  return renderWorkspaceId ? { ownerId: renderWorkspaceId } : {}
}
function envGroupSummary(group: Record<string, unknown>) {
  const vars = Array.isArray(group.envVars) ? group.envVars : []
  const files = Array.isArray(group.secretFiles) ? group.secretFiles : []
  return {
    id: group.id, name: group.name, ownerId: group.ownerId, environmentId: group.environmentId,
    createdAt: group.createdAt, updatedAt: group.updatedAt,
    serviceLinks: Array.isArray(group.serviceLinks) ? group.serviceLinks : [],
    variableKeys: vars.map(item => ({ key: asObject(item).key, valueConfigured: typeof asObject(item).value === 'string' && Boolean(asObject(item).value) })),
    secretFileNames: files.map(item => asObject(item).name),
  }
}
async function handle(action: string, payload: Record<string, unknown>, actorId: string) {
  const pageLimit = '100'
  switch (action) {
    case 'health': {
      if (!renderKey) return { configured: false, connected: false, workspaceConfigured: Boolean(renderWorkspaceId) }
      await renderApi('/services?limit=1&includePreviews=false')
      return { configured: true, connected: true, workspaceConfigured: Boolean(renderWorkspaceId) }
    }
    case 'list_services': {
      const result = await renderApi('/services' + query({ limit: pageLimit, includePreviews: 'true', ...workspaceQuery() }))
      return { items: unwrapList(result, 'service').map(item => redact(item)) }
    }
    case 'get_service': {
      const id = renderId(payload.serviceId, 'Service ID')
      return redact(await renderApi('/services/' + id))
    }
    case 'list_deploys': {
      const id = renderId(payload.serviceId, 'Service ID')
      const result = await renderApi('/services/' + id + '/deploys?limit=30')
      return { items: unwrapList(result, 'deploy').map(item => redact(item)) }
    }
    case 'trigger_deploy': {
      const id = renderId(payload.serviceId, 'Service ID')
      const result = await renderApi('/services/' + id + '/deploys', 'POST', { clearCache: payload.clearCache === true ? 'clear' : 'do_not_clear' })
      await audit(actorId, 'deploy_triggered', { service_id: id, clear_cache: payload.clearCache === true })
      return redact(result)
    }
    case 'suspend_service':
    case 'resume_service': {
      const id = renderId(payload.serviceId, 'Service ID')
      await renderApi('/services/' + id + (action === 'suspend_service' ? '/suspend' : '/resume'), 'POST')
      await audit(actorId, action, { service_id: id })
      return { serviceId: id, suspended: action === 'suspend_service' }
    }
    case 'update_service_settings': {
      const id = renderId(payload.serviceId, 'Service ID')
      const patch: Record<string, unknown> = {}
      if (payload.autoDeployTrigger !== undefined) {
        if (!['commit', 'checksPass', 'off'].includes(String(payload.autoDeployTrigger))) throw new Error('Unsupported auto-deploy setting.')
        patch.autoDeployTrigger = payload.autoDeployTrigger
      }
      if (payload.notifyOnFail !== undefined) {
        if (!['default', 'notify', 'ignore'].includes(String(payload.notifyOnFail))) throw new Error('Unsupported deployment notification setting.')
        patch.notifyOnFail = payload.notifyOnFail
      }
      if (!Object.keys(patch).length) throw new Error('Choose a supported service setting to update.')
      const result = await renderApi('/services/' + id, 'PATCH', patch)
      await audit(actorId, 'service_settings_updated', { service_id: id, changed_fields: Object.keys(patch), settings: patch })
      return redact(result)
    }
    case 'list_env_vars': {
      const id = renderId(payload.serviceId, 'Service ID')
      const result = await renderApi('/services/' + id + '/env-vars?limit=100')
      const items = unwrapList(result, 'envVar')
      return { items: items.map(item => {
        const variable = asObject(item)
        return { key: variable.key, valueConfigured: typeof variable.value === 'string' && variable.value.length > 0 }
      }) }
    }
    case 'set_env_var': {
      const id = renderId(payload.serviceId, 'Service ID')
      const key = envKey(payload.key)
      if (typeof payload.value !== 'string' || payload.value.length > 10000) throw new Error('Environment variable values must be text and no longer than 10,000 characters.')
      await renderApi('/services/' + id + '/env-vars/' + encodeURIComponent(key), 'PUT', { value: payload.value })
      let deploy: unknown = null
      if (payload.deployNow === true) deploy = await renderApi('/services/' + id + '/deploy', 'POST', { clearCache: false })
      await audit(actorId, 'service_env_var_set', { service_id: id, key, deployed: payload.deployNow === true })
      return { serviceId: id, key, saved: true, deployed: payload.deployNow === true, deploy: redact(deploy) }
    }
    case 'delete_env_var': {
      const id = renderId(payload.serviceId, 'Service ID')
      const key = envKey(payload.key)
      if (payload.confirmKey !== key) throw new Error('Enter the exact environment variable name to confirm deletion.')
      await renderApi('/services/' + id + '/env-vars/' + encodeURIComponent(key), 'DELETE')
      await audit(actorId, 'service_env_var_deleted', { service_id: id, key })
      return { serviceId: id, key, deleted: true }
    }
    case 'list_env_groups': {
      const result = await renderApi('/env-groups' + query({ limit: pageLimit, ...workspaceQuery() }))
      return { items: unwrapList(result, 'envGroup').map(item => envGroupSummary(asObject(item))) }
    }
    case 'set_env_group_var': {
      const groupId = renderId(payload.groupId, 'Environment group ID')
      const key = envKey(payload.key)
      if (typeof payload.value !== 'string' || payload.value.length > 10000) throw new Error('Environment group values must be text and no longer than 10,000 characters.')
      await renderApi('/env-groups/' + groupId + '/env-vars/' + encodeURIComponent(key), 'PUT', { value: payload.value })
      await audit(actorId, 'environment_group_variable_set', { environment_group_id: groupId, key })
      return { groupId, key, saved: true }
    }
    case 'list_postgres': {
      const result = await renderApi('/postgres' + query({ limit: pageLimit, includeReplicas: 'true', ...workspaceQuery() }))
      return { items: unwrapList(result, 'postgres').map(item => redact(item)) }
    }
    case 'list_key_value': {
      const result = await renderApi('/key-value' + query({ limit: pageLimit, ...workspaceQuery() }))
      return { items: unwrapList(result, 'keyValue').map(item => redact(item)) }
    }
    case 'list_projects': {
      const result = await renderApi('/projects' + query({ limit: pageLimit, ...workspaceQuery() }))
      return { items: unwrapList(result, 'project').map(item => redact(item)) }
    }
    case 'list_environments': {
      const projectId = renderId(payload.projectId, 'Project ID')
      const result = await renderApi('/environments' + query({ projectId, limit: pageLimit, ...workspaceQuery() }))
      return { items: unwrapList(result, 'environment').map(item => redact(item)) }
    }
    case 'list_blueprints': {
      const result = await renderApi('/blueprints' + query({ limit: pageLimit, ...workspaceQuery() }))
      return { items: unwrapList(result, 'blueprint').map(item => redact(item)) }
    }
    case 'list_workflows': {
      const result = await renderApi('/workflows' + query({ limit: pageLimit, ...workspaceQuery() }))
      return { items: unwrapList(result, 'workflow').map(item => redact(item)) }
    }
    case 'list_custom_domains': {
      const id = renderId(payload.serviceId, 'Service ID')
      const result = await renderApi('/services/' + id + '/custom-domains?limit=100')
      return { items: unwrapList(result, 'customDomain').map(item => redact(item)) }
    }
    case 'add_custom_domain': {
      const id = renderId(payload.serviceId, 'Service ID')
      const name = requiredString(payload.name, 'Custom domain', 253).toLowerCase()
      if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(name)) throw new Error('Enter a valid fully-qualified domain name.')
      const result = await renderApi('/services/' + id + '/custom-domains', 'POST', { name })
      await audit(actorId, 'custom_domain_added', { service_id: id, domain: name })
      return redact(result)
    }
    case 'delete_custom_domain': {
      const id = renderId(payload.serviceId, 'Service ID')
      const domain = requiredString(payload.domainId, 'Domain ID or name', 253)
      if (payload.confirmDomain !== domain) throw new Error('Enter the exact domain ID or name to confirm deletion.')
      await renderApi('/services/' + id + '/custom-domains/' + encodeURIComponent(domain), 'DELETE')
      await audit(actorId, 'custom_domain_deleted', { service_id: id, domain })
      return { serviceId: id, domain, deleted: true }
    }
    case 'list_service_events': {
      const id = renderId(payload.serviceId, 'Service ID')
      const startTime = typeof payload.startTime === 'string' ? payload.startTime : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
      const result = await renderApi('/services/' + id + '/events' + query({ limit: '50', startTime }))
      return { items: unwrapList(result, 'event').map(item => redact(item)) }
    }
    case 'get_metrics': {
      const id = renderId(payload.resourceId, 'Resource ID')
      const startTime = typeof payload.startTime === 'string' ? payload.startTime : new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
      const endTime = typeof payload.endTime === 'string' ? payload.endTime : new Date().toISOString()
      const params = query({ resource: id, startTime, endTime, resolutionSeconds: '300' })
      const [cpu, memory] = await Promise.allSettled([
        renderApi('/metrics/cpu' + params),
        renderApi('/metrics/memory' + params),
      ])
      return {
        cpu: cpu.status === 'fulfilled' ? cpu.value : { unavailable: true },
        memory: memory.status === 'fulfilled' ? memory.value : { unavailable: true },
      }
    }
    case 'list_logs': {
      const id = renderId(payload.resourceId, 'Resource ID')
      if (!renderWorkspaceId) {
        const error = new Error('Add RENDER_WORKSPACE_ID to Supabase Edge Function secrets to enable workspace log queries.') as Error & { code?: string }
        error.code = 'render_workspace_not_configured'
        throw error
      }
      const startTime = typeof payload.startTime === 'string' ? payload.startTime : new Date(Date.now() - 60 * 60 * 1000).toISOString()
      const endTime = typeof payload.endTime === 'string' ? payload.endTime : new Date().toISOString()
      const result = await renderApi('/logs' + query({ ownerId: renderWorkspaceId, resource: id, limit: '100', direction: 'backward', startTime, endTime }))
      return result
    }
    case 'list_audit_logs': {
      if (!renderWorkspaceId) {
        const error = new Error('Add RENDER_WORKSPACE_ID to Supabase Edge Function secrets to enable workspace audit logs.') as Error & { code?: string }
        error.code = 'render_workspace_not_configured'
        throw error
      }
      const auditKey = Deno.env.get('RENDER_AUDIT_API_KEY') || renderKey
      const result = await renderApi('/owners/' + renderId(renderWorkspaceId, 'Render workspace ID') + '/audit-logs?limit=100', 'GET', undefined, auditKey)
      return redact(result)
    }
    default:
      throw new Error('Unsupported Render administration action.')
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405)
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !admin) return json({ ok: false, error: 'Tikora admin service is not configured.' }, 503)
  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return json({ ok: false, error: 'Authentication required.' }, 401)
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return json({ ok: false, error: 'Invalid or expired Tikora session.' }, 401)
  const { data: grant, error: grantError } = await admin.from('tikora_admins').select('role').eq('user_id', authData.user.id).maybeSingle()
  if (grantError || grant?.role !== 'super_admin') return json({ ok: false, error: 'Only a Tikora Super Admin can access Render controls.' }, 403)
  let body: Record<string, unknown>
  try { body = asObject(await request.json()) } catch { return json({ ok: false, error: 'Invalid JSON body.' }, 400) }
  try {
    const data = await handle(String(body.action ?? ''), asObject(body.payload), authData.user.id)
    return json({ ok: true, data })
  } catch (cause) {
    const error = cause as Error & { code?: string; status?: number }
    const code = error.code ?? 'render_operation_failed'
    const status = code === 'render_not_configured' || code === 'render_workspace_not_configured' ? 200 : error.status === 401 || error.status === 403 || error.status === 429 ? error.status : 400
    return json({ ok: false, code, error: error.message || 'Render administration request failed.' }, status)
  }
})
