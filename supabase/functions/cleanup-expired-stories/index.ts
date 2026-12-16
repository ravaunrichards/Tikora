import { createClient } from 'npm:@supabase/supabase-js@2.120.0'

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const secret = Deno.env.get('STORIES_CLEANUP_SECRET')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!secret || !supabaseUrl || !serviceRoleKey) {
    return json({ error: 'Story cleanup is not configured' }, 503)
  }
  if (request.headers.get('Authorization') !== 'Bearer ' + secret) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    db: { schema: 'tikora' },
    auth: { persistSession: false, autoRefreshToken: false },
  })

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
