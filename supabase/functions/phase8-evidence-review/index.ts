import { createClient } from 'npm:@supabase/supabase-js@2.120.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authorization = request.headers.get('Authorization') ?? ''
  if (!authorization.startsWith('Bearer ')) return json({ error: 'Authorization required' }, 401)

  const url = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!url || !anonKey || !serviceRoleKey) return json({ error: 'Evidence review service is not configured.' }, 503)

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: auth, error: authError } = await caller.auth.getUser()
  if (authError || !auth.user) return json({ error: 'Invalid session.' }, 401)

  let applicationId = ''
  try {
    const body = await request.json()
    applicationId = typeof body?.applicationId === 'string' ? body.applicationId : ''
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(applicationId)) return json({ error: 'Valid application ID is required.' }, 400)

  // Check admin rights using the caller JWT; never trust a client-supplied role.
  const { data: isAdmin, error: roleError } = await caller.rpc('is_tikora_profile_admin', { p_user_id: auth.user.id })
  if (roleError || isAdmin !== true) return json({ error: 'Administrator access required.' }, 403)

  // The caller-scoped RPC independently enforces require_tikora_admin().
  const { data: queue, error: queueError } = await caller.rpc('admin_list_phase8_applications')
  if (queueError || !queue) return json({ error: 'Could not load the administrator review queue.' }, 503)
  const applications = (queue as Record<string, unknown>).verification
  const application = Array.isArray(applications)
    ? applications.find((item) => item && typeof item === 'object' && (item as Record<string, unknown>).id === applicationId) as Record<string, unknown> | undefined
    : undefined
  if (!application) return json({ error: 'Application is not in the current review queue.' }, 404)

  const userId = typeof application.user_id === 'string' ? application.user_id : ''
  const paths = Array.isArray(application.evidence_object_paths) ? application.evidence_object_paths : []
  if (!userId || paths.length > 20 || paths.some((path) => typeof path !== 'string' || !path.startsWith(userId + '/') || path.includes('..'))) {
    return json({ error: 'Application evidence references are invalid.' }, 409)
  }
  if (!paths.length) return json({ files: [] })

  const service = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: signedFiles, error: signError } = await service.storage
    .from('tikora-verification-evidence')
    .createSignedUrls(paths as string[], 5 * 60)
  if (signError || !signedFiles) return json({ error: 'Could not create secure evidence links.' }, 503)

  return json({
    files: signedFiles.map((file) => ({
      path: file.path,
      signedUrl: file.signedUrl,
      error: file.error ?? null,
      expiresIn: 300,
    })),
  })
})
