import { createClient } from "npm:@supabase/supabase-js@2.120.1"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

function response(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  })
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (request.method !== "POST") return response(405, { success: false, error: "Method not allowed" })

  const authorization = request.headers.get("Authorization") ?? ""
  if (!authorization.startsWith("Bearer ")) {
    return response(401, { success: false, error: "Sign in before deleting your Tikora account." })
  }

  const url = Deno.env.get("SUPABASE_URL")
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  if (!url || !anonKey || !serviceRoleKey) {
    return response(503, { success: false, error: "Account deletion is not configured on this Tikora deployment." })
  }

  let confirmation = ""
  try {
    const body = await request.json()
    confirmation = typeof body?.confirmation === "string" ? body.confirmation.trim() : ""
  } catch {
    return response(400, { success: false, error: "A username confirmation is required." })
  }

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: userData, error: userError } = await userClient.auth.getUser()
  const user = userData.user
  if (userError || !user) return response(401, { success: false, error: "Your Tikora session is invalid. Sign in again." })

  const admin = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const removeUserMedia = async (userId: string) => {
    const bucket = admin.storage.from("tikora-media")
    for (const folder of ["posts", "comments", "profiles", "stories"]) {
      const prefix = folder + "/" + userId
      for (let page = 0; page < 10000; page += 1) {
        // Always read from offset 0 because removing a page shifts the remaining list.
        const { data, error } = await bucket.list(prefix, { limit: 1000, offset: 0 })
        if (error) throw new Error("Could not clean account media: " + error.message)
        const paths = (data ?? [])
          .filter((entry) => Boolean(entry.id))
          .map((entry) => prefix + "/" + entry.name)
        if (paths.length) {
          const { error: removeError } = await bucket.remove(paths)
          if (removeError) throw new Error("Could not remove account media: " + removeError.message)
        }
        if (!data || data.length < 1000) break
      }
    }
  }

  const [{ data: profile, error: profileError }, { data: lifecycle, error: lifecycleError }] = await Promise.all([
    admin.from("profiles").select("username").eq("id", user.id).maybeSingle(),
    admin.from("account_lifecycle").select("status").eq("user_id", user.id).maybeSingle(),
  ])
  if (profileError || lifecycleError || !profile) {
    return response(500, { success: false, error: "Tikora could not verify the account details. No account was deleted." })
  }
  if (String(profile.username).toLowerCase() !== confirmation.toLowerCase()) {
    return response(400, { success: false, error: "The confirmation username does not match this account." })
  }
  if (lifecycle?.status !== "deactivated") {
    return response(409, { success: false, error: "Deactivate your account first, then return to complete permanent deletion." })
  }

  const { data: deletionBlockers, error: preflightError } = await admin.rpc(
    "preflight_tikora_account_deletion",
    { p_user_id: user.id },
  )
  if (preflightError || !Array.isArray(deletionBlockers)) {
    return response(503, {
      success: false,
      error: "Tikora could not verify retained account records. No account media or account data was removed. Please contact support.",
    })
  }
  if (deletionBlockers.length > 0) {
    console.warn("Account deletion blocked by retained references", deletionBlockers.map((item: { blocking_table?: string; blocking_column?: string; delete_rule?: string }) => ({
      table: item.blocking_table,
      column: item.blocking_column,
      rule: item.delete_rule,
    })))
    return response(409, {
      success: false,
      error: "Some financial, business, moderation or audit records must be handled under TIKORA's retention rules before permanent deletion. No account media or account data was removed. Please contact support.",
    })
  }

  try {
    await removeUserMedia(user.id)
  } catch (error) {
    return response(500, { success: false, error: error instanceof Error ? error.message : "Account media cleanup failed. No account was deleted." })
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id, false)
  if (deleteError) {
    return response(500, { success: false, error: "Tikora could not permanently delete the account: " + deleteError.message })
  }

  return response(200, { success: true })
})
