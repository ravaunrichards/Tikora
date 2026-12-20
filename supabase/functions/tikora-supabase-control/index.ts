import { createClient } from "npm:@supabase/supabase-js@2.120.1"

const PROJECT_REF = "wqakxkumflxptmhwktoz"
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const providerNames = new Set(["google","apple","github","azure","discord","facebook","gitlab","kakao","keycloak","linkedin_oidc","notion","slack","spotify","twitch","twitter"])
const authFields = new Set([
  "disable_signup","external_email_enabled","external_phone_enabled","external_anonymous_users_enabled",
  "mailer_autoconfirm","sms_autoconfirm","password_min_length","password_requirements","password_hibp_enabled",
  "security_update_password_require_reauthentication","security_refresh_token_reuse_interval",
  "security_manual_linking_enabled","security_captcha_enabled","smtp_admin_email","smtp_host",
  "smtp_port","smtp_user","smtp_pass","smtp_sender_name","mailer_subjects_invite",
  "mailer_templates_invite_content","mailer_subjects_confirmation","mailer_templates_confirmation_content",
  "mailer_subjects_recovery","mailer_templates_recovery_content","mailer_subjects_magic_link",
  "mailer_templates_magic_link_content","mailer_subjects_email_change","mailer_templates_email_change_content",
  "mailer_subjects_reauthentication","mailer_templates_reauthentication_content",
])
const secretLike = /(secret|password|smtp_pass|private_key|service_role|access_token|refresh_token)/i

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } })
}
function fail(status: number, code: string, message: string) {
  return json(status, { ok: false, code, error: message })
}
function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}
}
const safePasswordSettings = new Set(["password_hibp_enabled", "password_min_length", "password_requirements"])

function redactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactValue)
  if (!value || typeof value !== "object") return value
  const safe: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (safePasswordSettings.has(key)) safe[key] = entry
    else if (secretLike.test(key)) safe[key + "_configured"] = typeof entry === "string" ? entry.length > 0 : Boolean(entry)
    else safe[key] = redactValue(entry)
  }
  return safe
}
function redactObject(value: unknown): Record<string, unknown> {
  return asObject(redactValue(value))
}
function safeUser(user: Record<string, unknown>) {
  const meta = asObject(user.app_metadata)
  return {
    id: user.id, email: user.email ?? null, phone: user.phone ?? null,
    created_at: user.created_at ?? null, confirmed_at: user.confirmed_at ?? null,
    last_sign_in_at: user.last_sign_in_at ?? null, banned_until: user.banned_until ?? null,
    is_anonymous: user.is_anonymous ?? false,
    providers: Array.isArray(meta.providers) ? meta.providers : [],
  }
}
const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? ""
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? ""
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
const managementToken = Deno.env.get("SUPABASE_MANAGEMENT_API_TOKEN") ?? ""
const admin = supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null

async function management(path: string, method = "GET", body?: unknown) {
  if (!managementToken) {
    const error = new Error("Add SUPABASE_MANAGEMENT_API_TOKEN to the Tikora Edge Function secrets to enable project configuration controls.") as Error & { code?: string }
    error.code = "management_api_not_configured"
    throw error
  }
  const response = await fetch("https://api.supabase.com/v1/projects/" + PROJECT_REF + path, {
    method,
    headers: { Authorization: "Bearer " + managementToken, Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  if (response.status === 204) return null
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error("Supabase Management API rejected the request (HTTP " + response.status + "). Check the token scope and selected setting.") as Error & { code?: string }
    error.code = "management_api_request_failed"
    throw error
  }
  return payload
}
async function audit(actorId: string, action: string, details: Record<string, unknown>, targetUserId?: string) {
  if (!admin) return
  const { error } = await admin.from("tikora_admin_audit_log").insert({
    actor_user_id: actorId, action: "supabase_" + action, target_user_id: targetUserId ?? null, details,
  })
  if (error) throw new Error("The action completed, but its Tikora audit entry could not be saved. Contact a platform owner.")
}

type LifecycleRpc = (functionName: string, args: Record<string, unknown>) => Promise<{ error: { message: string } | null }>

async function handle(action: string, payload: Record<string, unknown>, actorId: string, lifecycleRpc: LifecycleRpc) {
  if (!admin) throw new Error("Supabase server administration is not configured.")
  switch (action) {
    case "get_auth":
      return redactObject(await management("/config/auth"))
    case "update_auth": {
      const patch = asObject(payload.patch)
      const clean: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(patch)) {
        if (!authFields.has(key)) throw new Error("That authentication setting is not available in this control centre.")
        if (key === "smtp_pass" && typeof value !== "string") throw new Error("The SMTP password must be text.")
        if ((key.endsWith("_enabled") || key === "disable_signup" || key === "mailer_autoconfirm" || key === "sms_autoconfirm" || key === "security_manual_linking_enabled" || key === "security_captcha_enabled" || key === "security_update_password_require_reauthentication") && typeof value !== "boolean") throw new Error("An authentication toggle has an invalid type.")
        if ((key === "password_min_length" || key === "smtp_port" || key === "security_refresh_token_reuse_interval") && (!Number.isInteger(value) || Number(value) < 0)) throw new Error("A numeric authentication setting has an invalid value.")
        clean[key] = value
      }
      if (!Object.keys(clean).length) throw new Error("Choose at least one supported authentication setting.")
      await management("/config/auth", "PATCH", clean)
      await audit(actorId, "auth_settings_updated", { changed_fields: Object.keys(clean).filter(key => !secretLike.test(key)) })
      return { updated: Object.keys(clean).filter(key => !secretLike.test(key)) }
    }
    case "update_provider": {
      const provider = String(payload.provider ?? "")
      if (!providerNames.has(provider) || typeof payload.enabled !== "boolean") throw new Error("The identity provider or enabled state is invalid.")
      const patch: Record<string, unknown> = { ["external_" + provider + "_enabled"]: payload.enabled }
      if (typeof payload.clientId === "string" && payload.clientId.trim()) patch["external_" + provider + "_client_id"] = payload.clientId.trim()
      if (typeof payload.clientSecret === "string" && payload.clientSecret.length) patch["external_" + provider + "_secret"] = payload.clientSecret
      await management("/config/auth", "PATCH", patch)
      await audit(actorId, "auth_provider_updated", { provider, enabled: payload.enabled, client_id_updated: Boolean(payload.clientId), credential_updated: Boolean(payload.clientSecret) })
      return { provider, enabled: payload.enabled, credentialUpdated: Boolean(payload.clientSecret) }
    }
    case "list_users": {
      const page = Math.max(1, Math.min(1000, Number(payload.page) || 1))
      const perPage = Math.max(1, Math.min(100, Number(payload.perPage) || 50))
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
      if (error) throw error
      const { data: grants } = await admin.from("tikora_admins").select("user_id,role")
      const roleByUser = new Map((grants ?? []).map(grant => [grant.user_id, grant.role]))
      return { users: (data.users ?? []).map(user => ({ ...safeUser(user as unknown as Record<string, unknown>), admin_role: roleByUser.get(user.id) ?? null })), page, perPage }
    }
    case "invite_user": {
      const email = String(payload.email ?? "").trim().toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.")
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email)
      if (error) throw error
      await audit(actorId, "auth_user_invited", { email }, data.user?.id)
      return { id: data.user?.id, email: data.user?.email }
    }
    case "update_user": {
      const userId = String(payload.userId ?? "")
      const operation = String(payload.operation ?? "")
      if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(userId)) throw new Error("The selected user ID is invalid.")
      if (userId === actorId) throw new Error("You cannot suspend your own Super Admin account.")
      const { data: target, error: targetError } = await admin.auth.admin.getUserById(userId)
      if (targetError || !target.user) throw new Error("The selected user could not be found.")
      const { data: protectedGrant } = await admin.from("tikora_admins").select("role").eq("user_id", userId).maybeSingle()
      if (protectedGrant) throw new Error("Tikora administrator accounts are protected from Auth user-management actions.")
      if (operation === "ban" || operation === "unban") {
        const reason = String(payload.reason ?? "").trim()
        if (operation === "ban" && !reason) throw new Error("A moderation reason is required before suspending an account.")
        if (operation === "ban" && reason.length > 500) throw new Error("The moderation reason must be 500 characters or fewer.")
        const lifecycle = await lifecycleRpc("admin_set_account_status", {
          p_user_id: userId, p_status: operation === "ban" ? "banned" : "active", ...(operation === "ban" ? { p_reason: reason } : {}),
        })
        if (lifecycle.error) throw lifecycle.error
        const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: operation === "ban" ? "876000h" : "none" })
        if (error) {
          if (operation === "ban") await lifecycleRpc("admin_set_account_status", { p_user_id: userId, p_status: "active" })
          throw error
        }
      } else if (operation === "confirm_email") {
        const { error } = await admin.auth.admin.updateUserById(userId, { email_confirm: true })
        if (error) throw error
      } else throw new Error("Unsupported user operation.")
      await audit(actorId, "auth_user_" + operation, { user_email: target.user.email ?? null }, userId)
      return { userId, operation }
    }
    case "list_storage_buckets": {
      const { data, error } = await admin.storage.listBuckets()
      if (error) throw error
      return (data ?? []).map(bucket => ({
        id: bucket.id, name: bucket.name, public: bucket.public,
        fileSizeLimit: bucket.file_size_limit ?? null, allowedMimeTypes: bucket.allowed_mime_types ?? null,
        createdAt: bucket.created_at ?? null, updatedAt: bucket.updated_at ?? null,
      }))
    }
    case "create_storage_bucket": {
      const id = String(payload.id ?? "").trim()
      if (!/^[a-z0-9][a-z0-9._-]{1,62}$/.test(id)) throw new Error("Bucket IDs must be 2–63 lowercase letters, numbers, dots, underscores or hyphens.")
      const options: { public: boolean; fileSizeLimit?: number; allowedMimeTypes?: string[] } = { public: payload.public === true }
      const limit = Number(payload.fileSizeLimit)
      if (Number.isFinite(limit) && limit > 0) options.fileSizeLimit = limit
      if (typeof payload.allowedMimeTypes === "string" && payload.allowedMimeTypes.trim()) options.allowedMimeTypes = payload.allowedMimeTypes.split(",").map(v => v.trim()).filter(Boolean)
      const { data, error } = await admin.storage.createBucket(id, options)
      if (error) throw error
      await audit(actorId, "storage_bucket_created", { bucket_id: id, public: options.public })
      return data
    }
    case "update_storage_bucket": {
      const id = String(payload.id ?? "")
      if (!/^[a-z0-9][a-z0-9._-]{1,62}$/.test(id)) throw new Error("The bucket ID is invalid.")
      const { data: currentBucket, error: lookupError } = await admin.storage.getBucket(id)
      if (lookupError || !currentBucket) throw new Error("The selected bucket could not be found.")
      const options: { public: boolean; fileSizeLimit?: number; allowedMimeTypes?: string[] } = {
        public: typeof payload.public === "boolean" ? payload.public : currentBucket.public,
      }
      if (payload.fileSizeLimit !== undefined) {
        const size = Number(payload.fileSizeLimit)
        if (!Number.isFinite(size) || size < 1) throw new Error("File size limit must be a positive number of bytes.")
        options.fileSizeLimit = size
      }
      if (typeof payload.allowedMimeTypes === "string") options.allowedMimeTypes = payload.allowedMimeTypes.split(",").map(v => v.trim()).filter(Boolean)
      if (!Object.keys(options).length) throw new Error("Choose a bucket setting to update.")
      const { data, error } = await admin.storage.updateBucket(id, options)
      if (error) throw error
      await audit(actorId, "storage_bucket_updated", { bucket_id: id, changed_fields: Object.keys(options) })
      return data
    }
    case "delete_storage_bucket": {
      const id = String(payload.id ?? "")
      if (payload.confirmId !== id || !/^[a-z0-9][a-z0-9._-]{1,62}$/.test(id)) throw new Error("Type the exact bucket ID to confirm deletion.")
      const { error } = await admin.storage.deleteBucket(id)
      if (error) throw error
      await audit(actorId, "storage_bucket_deleted", { bucket_id: id })
      return { deleted: id }
    }
    case "update_storage_config": {
      const patch = asObject(payload.patch)
      const clean: Record<string, unknown> = {}
      if (patch.fileSizeLimit !== undefined) {
        const size = Number(patch.fileSizeLimit)
        if (!Number.isInteger(size) || size < 1 || size > 5368709120) throw new Error("The global upload limit must be between 1 byte and 5 GiB.")
        clean.fileSizeLimit = size
      }
      const requestedFeatures = asObject(patch.features)
      const features: Record<string, { enabled: boolean }> = {}
      for (const feature of ["imageTransformation", "s3Protocol", "purgeCache", "vectorBuckets"]) {
        if (requestedFeatures[feature] !== undefined) {
          const setting = asObject(requestedFeatures[feature])
          if (typeof setting.enabled !== "boolean") throw new Error("Storage feature toggles must be boolean.")
          features[feature] = { enabled: setting.enabled }
        }
      }
      if (Object.keys(features).length) clean.features = features
      if (!Object.keys(clean).length) throw new Error("Choose a supported Storage setting to update.")
      await management("/config/storage", "PATCH", clean)
      await audit(actorId, "storage_config_updated", { changed_fields: Object.keys(clean), features: Object.keys(features) })
      return { updated: Object.keys(clean) }
    }
    case "get_storage_config": return redactObject(await management("/config/storage"))
    case "get_database_config": return redactObject(await management("/config/database/postgres"))
    case "get_realtime_config": return redactObject(await management("/config/realtime"))
    case "list_functions": {
      const result = await management("/functions")
      const list = Array.isArray(result) ? result : Array.isArray(asObject(result).functions) ? asObject(result).functions as unknown[] : []
      return list.map(value => {
        const item = asObject(value)
        return { id: item.id, slug: item.slug, name: item.name, status: item.status, version: item.version, verify_jwt: item.verify_jwt, updated_at: item.updated_at }
      })
    }
    case "list_secrets": {
      const result = await management("/secrets")
      const list = Array.isArray(result) ? result : Array.isArray(asObject(result).secrets) ? asObject(result).secrets as unknown[] : []
      return list.map(value => {
        const item = asObject(value)
        return { name: item.name, updated_at: item.updated_at ?? item.updatedAt ?? null }
      })
    }
    case "list_api_keys": {
      const result = await management("/api-keys")
      const list = Array.isArray(result) ? result : Array.isArray(asObject(result).api_keys) ? asObject(result).api_keys as unknown[] : []
      return list.map(value => {
        const item = asObject(value)
        return { name: item.name, type: item.type, disabled: item.disabled ?? false, created_at: item.created_at ?? null }
      })
    }
    case "get_security": {
      const paths = [["security","/advisors/security"],["performance","/advisors/performance"],["health","/advisors/health"],["network","/network-restrictions"],["ssl","/ssl-enforcement"]] as const
      const results = await Promise.all(paths.map(async ([key, path]) => {
        try { return [key, await management(path)] as const }
        catch (error) { return [key, { unavailable: error instanceof Error ? error.message : "Unavailable" }] as const }
      }))
      return Object.fromEntries(results)
    }
    case "database_inventory": {
      if (!managementToken) {
        const error = new Error("Add SUPABASE_MANAGEMENT_API_TOKEN to the Tikora Edge Function secrets to enable database inventory.") as Error & { code?: string }
        error.code = "management_api_not_configured"
        throw error
      }
      const query = "select n.nspname as schema_name, c.relname as object_name, case c.relkind when 'r' then 'table' when 'p' then 'partitioned table' when 'v' then 'view' when 'm' then 'materialized view' else c.relkind::text end as object_type, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname not in ('pg_catalog','information_schema','auth','storage','vault','realtime','extensions') and n.nspname not like 'pg_toast%' and c.relkind in ('r','p','v','m') order by n.nspname, c.relname limit 500"
      const response = await fetch("https://api.supabase.com/v1/projects/" + PROJECT_REF + "/database/query", {
        method: "POST", headers: { Authorization: "Bearer " + managementToken, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query }),
      })
      if (!response.ok) throw new Error("Database inventory query failed (HTTP " + response.status + ").")
      return await response.json()
    }
    default: throw new Error("Unknown Supabase control action.")
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (request.method !== "POST") return fail(405, "method_not_allowed", "Use POST for Supabase control actions.")
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !admin) return fail(503, "server_not_configured", "Tikora Supabase server credentials are not configured.")
  const authorization = request.headers.get("Authorization") ?? ""
  if (!authorization.startsWith("Bearer ")) return fail(401, "unauthorized", "Sign in with a Tikora Super Admin account.")
  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } })
  const { data: authData, error: authError } = await userClient.auth.getUser()
  if (authError || !authData.user) return fail(401, "unauthorized", "Your Tikora session is invalid. Sign in again.")
  const { data: grant, error: grantError } = await admin.from("tikora_admins").select("role").eq("user_id", authData.user.id).maybeSingle()
  if (grantError || grant?.role !== "super_admin") return fail(403, "super_admin_required", "Only a Tikora Super Admin can access Supabase project controls.")
  let body: Record<string, unknown>
  try { body = asObject(await request.json()) } catch { return fail(400, "invalid_json", "The request body must be valid JSON.") }
  try {
    const lifecycleRpc = userClient.rpc.bind(userClient) as unknown as LifecycleRpc
    const data = await handle(String(body.action ?? ""), asObject(body.payload), authData.user.id, lifecycleRpc)
    return json(200, { ok: true, data })
  } catch (error) {
    const cause = error as Error & { code?: string }
    const code = cause.code ?? "supabase_control_failed"
    const status = code === "management_api_not_configured" || code === "management_api_request_failed" ? 200 : 400
    return json(status, { ok: false, code, error: cause.message || "The Supabase control action failed." })
  }
})
