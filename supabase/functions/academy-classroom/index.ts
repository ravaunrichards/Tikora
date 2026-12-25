import { createClient } from 'npm:@supabase/supabase-js@2.120.1'
import { AccessToken } from 'npm:livekit-server-sdk@2.21.0'
import { createLiveKitRoomService, getLiveKitProviderConfig } from '../_shared/livekit.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}
function fail(message: string, status = 400) { return json({ error: message }, status) }

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return fail('Method not allowed', 405)
  const authorization = request.headers.get('Authorization')
  if (!authorization) return fail('TIKORA sign-in is required.', 401)
  const url = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!url || !anonKey || !serviceKey) return fail('Academy classroom service is not configured.', 503)

  const authClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: auth, error: authError } = await authClient.auth.getUser()
  if (authError || !auth.user) return fail('Your TIKORA session is invalid or expired.', 401)
  const userId = auth.user.id
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  let body: { action?: string; courseId?: string; sessionId?: string; preferences?: Record<string, unknown> }
  try { body = await request.json() } catch { return fail('Invalid request body.') }
  const action = body.action ?? ''
  const { data: platform, error: platformError } = await admin.from('academy_platform_settings')
    .select('academy_enabled,maintenance_mode,enrollment_open,live_classes_enabled').eq('singleton', true).single()
  if (platformError || !platform) return fail('Academy platform settings are unavailable.', 503)
  if (action === 'status') return json({ enabled: platform.academy_enabled, maintenanceMode: platform.maintenance_mode, enrollmentOpen: platform.enrollment_open, liveClassesEnabled: platform.live_classes_enabled })
  if (!platform.academy_enabled || platform.maintenance_mode) return fail('Tikora Academy is temporarily unavailable.', 503)

  const { data: adminGrant } = await admin.from('tikora_admins').select('role').eq('user_id', userId).maybeSingle()
  const isAdmin = Boolean(adminGrant && ['admin', 'super_admin'].includes(adminGrant.role))

  if (action === 'catalog-controls') {
    const { data: courses, error } = await admin.from('academy_course_controls')
      .select('course_id,title,is_published,enrollment_open').order('title', { ascending: true })
    if (error) return fail('Could not load Academy course availability.', 503)
    return json({ courses: courses ?? [], enrollmentOpen: platform.enrollment_open })
  }

  if (action === 'preferences-get') {
    let { data: prefs, error } = await admin.from('academy_user_preferences').select('*').eq('user_id', userId).maybeSingle()
    if (error) return fail('Could not load Academy privacy preferences.', 503)
    if (!prefs) {
      const created = await admin.from('academy_user_preferences').insert({ user_id: userId }).select('*').single()
      if (created.error) return fail('Could not initialize Academy privacy preferences.', 503)
      prefs = created.data
    }
    const { user_id: _userId, updated_at: _updatedAt, ...safePrefs } = prefs
    return json({ preferences: safePrefs })
  }

  if (action === 'preferences-save') {
    const input = body.preferences ?? {}
    const allowed = ['profile_public', 'show_progress', 'allow_messages', 'share_progress_to_tikora', 'show_name_in_class']
    const patch: Record<string, boolean> = {}
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(input, key)) {
        if (typeof input[key] !== 'boolean') return fail('Privacy preferences must be boolean values.')
        patch[key] = input[key] as boolean
      }
    }
    if (!Object.keys(patch).length) return fail('No supported privacy preferences were supplied.')
    const { data: current } = await admin.from('academy_user_preferences').select('*').eq('user_id', userId).maybeSingle()
    const { data, error } = await admin.from('academy_user_preferences')
      .upsert({ user_id: userId, ...(current ?? {}), ...patch, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      .select('profile_public,show_progress,allow_messages,share_progress_to_tikora,show_name_in_class').single()
    if (error || !data) return fail('Could not save Academy privacy preferences.', 503)
    return json({ preferences: data })
  }

  if (action === 'list') {
    const since = new Date(Date.now() - 7 * 86400000).toISOString()
    const { data: sessions, error } = await admin.from('academy_class_sessions')
      .select('id,course_id,title,description,instructor_id,starts_at,ends_at,status')
      .gte('starts_at', since).gt('ends_at', new Date().toISOString()).in('status', ['scheduled', 'live']).order('starts_at', { ascending: true }).limit(100)
    if (error) return fail('Could not load Academy class timetable.', 503)
    const courseIds = [...new Set((sessions ?? []).map(item => item.course_id))]
    const [{ data: enrolments }, { data: controls }, { data: prefs }] = await Promise.all([
      admin.from('academy_course_enrollments').select('course_id,status').eq('user_id', userId).eq('status', 'active'),
      admin.from('academy_course_controls').select('course_id,title,is_published,enrollment_open').in('course_id', courseIds.length ? courseIds : ['__none__']),
      admin.from('academy_user_preferences').select('show_name_in_class').eq('user_id', userId).maybeSingle(),
    ])
    const enrolled = new Set((enrolments ?? []).map(row => row.course_id))
    const courseMap = new Map((controls ?? []).map(row => [row.course_id, row]))
    const result = (sessions ?? []).map(item => {
      const course = courseMap.get(item.course_id)
      const instructor = item.instructor_id === userId
      return {
        ...item,
        course_title: course?.title ?? item.course_id,
        instructor_name: 'Academy instructor',
        is_enrolled: isAdmin || instructor || enrolled.has(item.course_id),
        can_join: platform.live_classes_enabled && (isAdmin || instructor || (enrolled.has(item.course_id) && item.status === 'live')),
        live_classes_enabled: platform.live_classes_enabled,
        enrollment_open: platform.enrollment_open && course?.enrollment_open === true,
        can_enroll: !enrolled.has(item.course_id) && platform.enrollment_open && course?.is_published === true && course?.enrollment_open === true,
        show_name_in_class: prefs?.show_name_in_class !== false,
      }
    })
    return json({ sessions: result })
  }

  if (action === 'enroll') {
    if (!platform.enrollment_open) return fail('Academy enrolment is currently closed.', 403)
    const courseId = body.courseId?.trim() ?? ''
    const { data: course, error: courseError } = await admin.from('academy_course_controls')
      .select('course_id,is_published,enrollment_open').eq('course_id', courseId).maybeSingle()
    if (courseError || !course || !course.is_published || !course.enrollment_open) return fail('This course is not currently open for enrolment.', 403)
    const { error } = await admin.from('academy_course_enrollments').upsert({ course_id: courseId, user_id: userId, status: 'active' }, { onConflict: 'course_id,user_id' })
    if (error) return fail('Could not complete your course enrolment.', 503)
    return json({ enrolled: true, courseId })
  }

  if (action === 'join') {
    if (!platform.live_classes_enabled) return fail('Live classes are currently disabled by Academy administration.', 403)
    const sessionId = body.sessionId ?? ''
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(sessionId)) return fail('Invalid class session ID.')
    const { data: session, error } = await admin.from('academy_class_sessions')
      .select('id,course_id,title,instructor_id,starts_at,ends_at,room_name,status').eq('id', sessionId).maybeSingle()
    if (error || !session || !['scheduled', 'live'].includes(session.status)) return fail('Class session is no longer available.', 404)
    const instructor = session.instructor_id === userId
    const { data: enrollment } = await admin.from('academy_course_enrollments').select('course_id')
      .eq('course_id', session.course_id).eq('user_id', userId).eq('status', 'active').maybeSingle()
    if (!isAdmin && !instructor && !enrollment) return fail('Enrol in this course before joining its classroom.', 403)
    const now = Date.now()
    const starts = new Date(session.starts_at).getTime()
    const ends = new Date(session.ends_at).getTime()
    if (now > ends) return fail('This class has ended.', 410)
    if (session.status === 'scheduled') {
      if (!instructor && !isAdmin) return fail('The instructor has not opened this classroom yet.', 409)
      if (now < starts - 15 * 60000) return fail('The classroom opens 15 minutes before the scheduled start.', 409)
      await admin.from('academy_class_sessions').update({ status: 'live', updated_at: new Date().toISOString() }).eq('id', session.id)
    }
    let liveKit
    try { liveKit = getLiveKitProviderConfig() } catch (cause) { return fail(cause instanceof Error ? cause.message : 'LiveKit is not configured.', 503) }
    const roomService = createLiveKitRoomService(liveKit)
    try {
      const existing = await roomService.listRooms()
      if (!existing.some(room => room.name === session.room_name)) {
        await roomService.createRoom({ name: session.room_name, emptyTimeout: 300, departureTimeout: 60, maxParticipants: 100 })
      }
    } catch (cause) {
      console.error('[academy-classroom] LiveKit room initialization failed:', cause instanceof Error ? cause.message : 'unknown')
      return fail('The live classroom provider could not initialize this session.', 503)
    }
    const role = instructor || isAdmin ? 'instructor' : 'learner'
    const { data: privacy } = await admin.from('academy_user_preferences').select('show_name_in_class').eq('user_id', userId).maybeSingle()
    const displayName = privacy?.show_name_in_class === false
      ? 'Learner'
      : String(auth.user.user_metadata?.display_name ?? auth.user.user_metadata?.full_name ?? auth.user.email?.split('@')[0] ?? 'Learner').slice(0, 80)
    await admin.from('academy_class_enrollments').upsert({
      session_id: session.id, user_id: userId, role, joined_at: new Date().toISOString(), left_at: null,
    }, { onConflict: 'session_id,user_id' })
    const token = new AccessToken(liveKit.apiKey, liveKit.apiSecret, {
      identity: userId, name: displayName, ttl: '90m',
      metadata: JSON.stringify({ feature: 'tikora-academy', sessionId: session.id, courseId: session.course_id, role }),
    })
    token.addGrant({ roomJoin: true, room: session.room_name, canPublish: true, canSubscribe: true })
    return json({ url: liveKit.url, token: await token.toJwt(), title: session.title, role })
  }

  if (action === 'leave') {
    const sessionId = body.sessionId ?? ''
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(sessionId)) return fail('Invalid class session ID.')
    const { data: row } = await admin.from('academy_class_enrollments').select('joined_at,attendance_seconds')
      .eq('session_id', sessionId).eq('user_id', userId).maybeSingle()
    if (!row) return json({ left: true })
    const elapsed = row.joined_at ? Math.max(0, Math.floor((Date.now() - new Date(row.joined_at).getTime()) / 1000)) : 0
    const { error } = await admin.from('academy_class_enrollments').update({
      left_at: new Date().toISOString(), attendance_seconds: (row.attendance_seconds ?? 0) + elapsed, updated_at: new Date().toISOString(),
    }).eq('session_id', sessionId).eq('user_id', userId)
    if (error) return fail('Could not record classroom attendance.', 503)
    return json({ left: true })
  }

  return fail('Unsupported Academy classroom action.', 400)
})
