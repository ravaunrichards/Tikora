import { createClient } from 'npm:@supabase/supabase-js@2.120.0'

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const authorization = request.headers.get('Authorization') ?? ''
  const secret = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!secret) return json({ error: 'Unauthorized' }, 401)
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ error: 'Story cleanup is not configured' }, 503)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authorized, error: authorizationError } = await admin.rpc(
    'verify_tikora_stories_cleanup_secret',
    { p_secret: secret },
  )
  if (authorizationError) {
    console.error('Could not verify scheduled cleanup authorization:', authorizationError.message)
    return json({ error: 'Story cleanup authorization is unavailable' }, 503)
  }
  if (authorized !== true) return json({ error: 'Unauthorized' }, 401)

  let deletedStories = 0
  let deletedObjects = 0
  while (true) {
    const { data: expired, error: readError } = await admin
      .from('creator_stories')
      .select('id, media_path')
      .lte('expires_at', new Date().toISOString())
      .order('expires_at', { ascending: true })
      .limit(500)

    if (readError) return json({ error: 'Could not read expired stories', detail: readError.message }, 500)
    if (!expired?.length) break

    const paths = expired.map((story) => story.media_path)
    const { error: storageError } = await admin.storage.from('tikora-media').remove(paths)
    if (storageError) return json({ error: 'Could not remove expired story media', detail: storageError.message }, 500)

    const ids = expired.map((story) => story.id)
    const { error: deleteError } = await admin.from('creator_stories').delete().in('id', ids)
    if (deleteError) return json({ error: 'Could not delete expired story records', detail: deleteError.message }, 500)

    deletedStories += ids.length
    deletedObjects += paths.length
    if (expired.length < 500) break
  }

  return json({ success: true, deletedStories, deletedObjects })
})
