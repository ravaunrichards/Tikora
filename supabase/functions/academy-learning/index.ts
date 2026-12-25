import { createClient } from 'npm:@supabase/supabase-js@2.120.1'

const allowedOrigins = new Set([
  'https://tikora-main.onrender.com',
  'https://tikora-academy.onrender.com',
  'http://localhost:4173',
  'http://localhost:5173',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:5173',
])

function corsHeaders(origin: string | null) {
  const allowed = origin && allowedOrigins.has(origin)
    ? origin
    : 'https://tikora-academy.onrender.com'
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}
function json(body: Record<string, unknown>, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}
function fail(message: string, status = 400, origin: string | null = null) {
  return json({ error: message }, status, origin)
}
function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(value)
}
function randomInt(max: number) {
  const value = new Uint32Array(1)
  crypto.getRandomValues(value)
  return value[0] % max
}
function secureShuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
function certificateNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '')
  return 'TA-' + date + '-' + crypto.randomUUID().slice(0, 8).toUpperCase()
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('Origin')
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(origin) })
  if (request.method !== 'POST') return fail('Method not allowed', 405, origin)
  if (origin && !allowedOrigins.has(origin)) return fail('Origin is not allowed.', 403, origin)

  const authorization = request.headers.get('Authorization')
  if (!authorization) return fail('A TIKORA sign-in is required.', 401, origin)

  const url = Deno.env.get('SUPABASE_URL') ?? ''
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!url || !anonKey || !serviceKey) return fail('Academy learning service is not configured.', 503, origin)

  const authClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: auth, error: authError } = await authClient.auth.getUser()
  if (authError || !auth.user) return fail('Your TIKORA session is invalid or expired.', 401, origin)

  const userId = auth.user.id
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  let body: {
    action?: string
    courseId?: string
    lessonKey?: string
    status?: string
    lastPositionSeconds?: number
    assessmentKey?: string
    questionCount?: number
    challengeId?: string
    answers?: number[]
  }
  try {
    body = await request.json()
  } catch {
    return fail('Invalid request body.', 400, origin)
  }

  const action = body.action ?? ''
  const { data: platform, error: platformError } = await admin
    .from('academy_platform_settings')
    .select('academy_enabled,maintenance_mode,enrollment_open,live_classes_enabled')
    .eq('singleton', true)
    .single()
  if (platformError || !platform) return fail('Academy platform settings are unavailable.', 503, origin)
  if (!platform.academy_enabled || platform.maintenance_mode) return fail('Tikora Academy is temporarily unavailable.', 503, origin)

  const { data: adminGrant } = await admin.from('tikora_admins')
    .select('role').eq('user_id', userId).maybeSingle()
  const isAdmin = Boolean(adminGrant && ['admin', 'super_admin'].includes(adminGrant.role))

  async function requireEnrollment(courseId: string) {
    const { data: course, error: courseError } = await admin.from('academy_course_controls')
      .select('course_id,title,is_published,enrollment_open')
      .eq('course_id', courseId).maybeSingle()
    if (courseError || !course || !course.is_published) return { error: 'This Academy course is not currently published.', status: 404 }
    if (!isAdmin) {
      const { data: enrollment, error } = await admin.from('academy_course_enrollments')
        .select('course_id').eq('course_id', courseId).eq('user_id', userId).eq('status', 'active').maybeSingle()
      if (error || !enrollment) return { error: 'Enrol in this course before accessing its learning records.', status: 403 }
    }
    return { course, error: null, status: 200 }
  }

  if (action === 'overview') {
    const [{ data: enrollments, error: enrollmentError }, { data: progress, error: progressError },
      { data: attempts, error: attemptError }, { data: certificates, error: certificateError }] = await Promise.all([
      admin.from('academy_course_enrollments').select('course_id,enrolled_at,status')
        .eq('user_id', userId).order('enrolled_at', { ascending: false }),
      admin.from('academy_lesson_progress').select('course_id,lesson_key,status,started_at,completed_at,last_position_seconds,completion_source')
        .eq('user_id', userId).order('updated_at', { ascending: false }),
      admin.from('academy_assessment_attempts').select('id,course_id,assessment_key,attempt_number,correct_count,question_count,score_percent,passed,submitted_at')
        .eq('user_id', userId).order('submitted_at', { ascending: false }).limit(100),
      admin.from('academy_certificates').select('id,course_id,certificate_number,verification_code,credential_title,issued_at,completed_lessons,total_lessons')
        .eq('user_id', userId).order('issued_at', { ascending: false }),
    ])
    if (enrollmentError || progressError || attemptError || certificateError) {
      return fail('Could not load your Academy learning records.', 503, origin)
    }
    const courseIds = [...new Set((enrollments ?? []).map(row => row.course_id))]
    const { data: courses, error: coursesError } = courseIds.length
      ? await admin.from('academy_course_controls').select('course_id,title').in('course_id', courseIds)
      : { data: [], error: null }
    if (coursesError) return fail('Could not load your Academy course titles.', 503, origin)
    return json({
      enrollments: enrollments ?? [],
      courses: courses ?? [],
      progress: progress ?? [],
      attempts: attempts ?? [],
      certificates: certificates ?? [],
    }, 200, origin)
  }

  if (action === 'progress-save') {
    const courseId = body.courseId?.trim() ?? ''
    const lessonKey = body.lessonKey?.trim() ?? ''
    const status = body.status ?? 'completed'
    if (!/^[a-z0-9][a-z0-9_-]{1,100}$/.test(courseId) || !/^\d{1,3}:\d{1,3}$/.test(lessonKey)) {
      return fail('A valid course and lesson identifier are required.', 400, origin)
    }
    if (!['in_progress', 'completed'].includes(status)) return fail('Invalid progress status.', 400, origin)
    const access = await requireEnrollment(courseId)
    if (access.error) return fail(access.error, access.status, origin)
    const { data: lesson, error: lessonError } = await admin.from('academy_course_lesson_catalog')
      .select('lesson_type').eq('course_id', courseId).eq('lesson_key', lessonKey).maybeSingle()
    if (lessonError || !lesson) return fail('This lesson was not found in the Academy curriculum.', 404, origin)
    if (lesson.lesson_type !== 'lesson') {
      return fail('Quiz and assessment completion must be recorded through the server assessment flow.', 403, origin)
    }
    const position = Number(body.lastPositionSeconds ?? 0)
    if (!Number.isInteger(position) || position < 0 || position > 86400) return fail('Invalid lesson position.', 400, origin)
    const now = new Date().toISOString()
    const { data: saved, error } = await admin.from('academy_lesson_progress').upsert({
      user_id: userId,
      course_id: courseId,
      lesson_key: lessonKey,
      status,
      started_at: now,
      completed_at: status === 'completed' ? now : null,
      last_position_seconds: position,
      completion_source: 'learner_self_attested',
      updated_at: now,
    }, { onConflict: 'user_id,course_id,lesson_key' })
      .select('course_id,lesson_key,status,started_at,completed_at,last_position_seconds,completion_source').single()
    if (error || !saved) return fail('Could not save your lesson progress.', 503, origin)
    return json({ progress: saved }, 200, origin)
  }

  if (action === 'assessment-start') {
    const courseId = body.courseId?.trim() ?? ''
    const assessmentKey = body.assessmentKey?.trim() ?? ''
    const requestedCount = Number(body.questionCount ?? 10)
    if (!/^[a-z0-9][a-z0-9_-]{1,100}$/.test(courseId) ||
        !/^\d{1,3}:\d{1,3}$/.test(assessmentKey) ||
        !Number.isInteger(requestedCount) || requestedCount < 1 || requestedCount > 60) {
      return fail('A valid course, assessment and question count are required.', 400, origin)
    }
    const access = await requireEnrollment(courseId)
    if (access.error) return fail(access.error, access.status, origin)
    const { data: lesson, error: lessonError } = await admin.from('academy_course_lesson_catalog')
      .select('lesson_title,lesson_type,is_final').eq('course_id', courseId).eq('lesson_key', assessmentKey).maybeSingle()
    if (lessonError || !lesson || lesson.lesson_type !== 'quiz') return fail('This assessment was not found.', 404, origin)
    const { data: pool, error: poolError } = await admin.from('academy_assessment_question_bank')
      .select('question_index,question_text,options').eq('course_id', courseId)
    if (poolError || !pool?.length) return fail('The server assessment question bank is unavailable.', 503, origin)
    const selected = secureShuffle(pool).slice(0, Math.min(requestedCount, pool.length))
    const questionIndices = selected.map(row => row.question_index)
    const { data: challenge, error: challengeError } = await admin.from('academy_assessment_challenges')
      .insert({ user_id: userId, course_id: courseId, assessment_key: assessmentKey, question_indices: questionIndices })
      .select('id,expires_at').single()
    if (challengeError || !challenge) return fail('Could not start this assessment.', 503, origin)
    return json({
      challengeId: challenge.id,
      expiresAt: challenge.expires_at,
      title: lesson.lesson_title,
      isFinal: lesson.is_final,
      questions: selected.map(row => ({ q: row.question_text, opts: row.options })),
    }, 200, origin)
  }

  if (action === 'assessment-submit') {
    if (!isUuid(body.challengeId)) return fail('A valid assessment challenge is required.', 400, origin)
    if (!Array.isArray(body.answers) || body.answers.length < 1 || body.answers.length > 60 ||
        !body.answers.every(value => Number.isInteger(value) && value >= 0 && value <= 3)) {
      return fail('Submit one valid answer for every assessment question.', 400, origin)
    }
    const now = new Date().toISOString()
    const { data: challenge, error: challengeError } = await admin.from('academy_assessment_challenges')
      .select('id,user_id,course_id,assessment_key,question_indices,expires_at,consumed_at')
      .eq('id', body.challengeId).eq('user_id', userId).maybeSingle()
    if (challengeError || !challenge || challenge.consumed_at || new Date(challenge.expires_at).getTime() <= Date.now()) {
      return fail('This assessment has expired or was already submitted. Start a new attempt.', 409, origin)
    }
    const indices = challenge.question_indices as number[]
    if (!indices.length || indices.length !== body.answers.length) return fail('Answer count does not match the assessment.', 400, origin)
    const access = await requireEnrollment(challenge.course_id)
    if (access.error) return fail(access.error, access.status, origin)

    // Consume the challenge atomically so concurrent submissions cannot create duplicate graded attempts.
    const { data: consumed, error: consumeError } = await admin.from('academy_assessment_challenges')
      .update({ consumed_at: now }).eq('id', challenge.id).is('consumed_at', null).select('id').maybeSingle()
    if (consumeError || !consumed) return fail('This assessment was already submitted. Start a new attempt.', 409, origin)

    const { data: answerRows, error: answerError } = await admin.from('academy_assessment_question_bank')
      .select('question_index,correct_index').eq('course_id', challenge.course_id).in('question_index', indices)
    if (answerError || !answerRows || answerRows.length !== indices.length) return fail('Assessment answer key is unavailable.', 503, origin)
    const answerMap = new Map(answerRows.map(row => [row.question_index, row.correct_index]))
    let correct = 0
    indices.forEach((questionIndex, index) => {
      if (answerMap.get(questionIndex) === body.answers![index]) correct++
    })
    const total = indices.length
    const percentage = Math.round((correct / total) * 10000) / 100
    const passed = percentage >= 80
    const { data: previousAttempts } = await admin.from('academy_assessment_attempts')
      .select('attempt_number').eq('user_id', userId).eq('course_id', challenge.course_id)
      .eq('assessment_key', challenge.assessment_key).order('attempt_number', { ascending: false }).limit(1)
    const attemptNumber = (previousAttempts?.[0]?.attempt_number ?? 0) + 1
    const { data: attempt, error: attemptError } = await admin.from('academy_assessment_attempts')
      .insert({
        user_id: userId, course_id: challenge.course_id, assessment_key: challenge.assessment_key,
        attempt_number: attemptNumber, question_indices: indices, submitted_answers: body.answers,
        correct_count: correct, question_count: total, score_percent: percentage, passed,
      }).select('id,attempt_number,correct_count,question_count,score_percent,passed,submitted_at').single()
    if (attemptError || !attempt) return fail('Could not record your assessment result.', 503, origin)

    if (passed) {
      await admin.from('academy_lesson_progress').upsert({
        user_id: userId, course_id: challenge.course_id, lesson_key: challenge.assessment_key,
        status: 'completed', started_at: now, completed_at: now, last_position_seconds: 0,
        completion_source: 'server_assessed', updated_at: now,
      }, { onConflict: 'user_id,course_id,lesson_key' })
    }

    let certificate: Record<string, unknown> | null = null
    const { data: assessmentLesson } = await admin.from('academy_course_lesson_catalog')
      .select('is_final').eq('course_id', challenge.course_id).eq('lesson_key', challenge.assessment_key).maybeSingle()
    if (passed && assessmentLesson?.is_final === true) {
      const [{ data: curriculum }, { data: completedLessons }, { data: passedAttempts }, { data: existingCertificate }] = await Promise.all([
        admin.from('academy_course_lesson_catalog').select('lesson_key,lesson_type')
          .eq('course_id', challenge.course_id),
        admin.from('academy_lesson_progress').select('lesson_key')
          .eq('user_id', userId).eq('course_id', challenge.course_id).eq('status', 'completed'),
        admin.from('academy_assessment_attempts').select('assessment_key')
          .eq('user_id', userId).eq('course_id', challenge.course_id).eq('passed', true),
        admin.from('academy_certificates').select('id,certificate_number,verification_code,credential_title,issued_at,completed_lessons,total_lessons')
          .eq('user_id', userId).eq('course_id', challenge.course_id).maybeSingle(),
      ])
      const requiredLessons = (curriculum ?? []).filter(row => row.lesson_type === 'lesson').map(row => row.lesson_key)
      const requiredQuizzes = (curriculum ?? []).filter(row => row.lesson_type === 'quiz').map(row => row.lesson_key)
      const completed = new Set((completedLessons ?? []).map(row => row.lesson_key))
      const passedKeys = new Set((passedAttempts ?? []).map(row => row.assessment_key))
      const allLessonsComplete = requiredLessons.length > 0 && requiredLessons.every(key => completed.has(key))
      const allAssessmentsPassed = requiredQuizzes.length > 0 && requiredQuizzes.every(key => passedKeys.has(key))
      if (allLessonsComplete && allAssessmentsPassed) {
        if (existingCertificate) {
          certificate = existingCertificate
        } else {
          const { data: course } = await admin.from('academy_course_controls').select('title')
            .eq('course_id', challenge.course_id).maybeSingle()
          const newCert = {
            user_id: userId,
            course_id: challenge.course_id,
            certificate_number: certificateNumber(),
            verification_code: crypto.randomUUID().replaceAll('-', '').toUpperCase(),
            credential_title: 'Tikora Academy Course Completion — ' + (course?.title ?? challenge.course_id),
            final_assessment_attempt_id: attempt.id,
            completed_lessons: requiredLessons.length,
            total_lessons: requiredLessons.length,
          }
          const { data: issued, error: issueError } = await admin.from('academy_certificates')
            .insert(newCert)
            .select('id,certificate_number,verification_code,credential_title,issued_at,completed_lessons,total_lessons')
            .single()
          if (!issueError && issued) certificate = issued
        }
      }
    }
    return json({ attempt, certificate }, 200, origin)
  }

  return fail('Unsupported Academy learning action.', 400, origin)
})
