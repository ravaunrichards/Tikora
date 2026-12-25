import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import { TikoraIcon3D } from './TikoraIcon3D'
import './academy-admin.css'

type Settings = { academy_enabled: boolean; maintenance_mode: boolean; enrollment_open: boolean; live_classes_enabled: boolean }
type Course = { course_id: string; title: string; is_published: boolean; enrollment_open: boolean }
type ClassSession = { id: string; course_id: string; course_title: string; title: string; starts_at: string; ends_at: string; status: string; attended_participants?: number; attendance_seconds?: number }
type Instructor = { course_id: string; course_title: string; user_id: string; email: string; username: string | null; display_name: string | null }
type State = { settings: Settings; courses: Course[]; sessions: ClassSession[]; instructors: Instructor[] }

const defaults: Settings = { academy_enabled: true, maintenance_mode: false, enrollment_open: true, live_classes_enabled: true }

function Toggle({ label, detail, checked, disabled, onChange }: { label: string; detail: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return <label className="academy-admin-toggle"><span><strong>{label}</strong><small>{detail}</small></span><input type="checkbox" checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)} /></label>
}

function localDateTime(value: number) {
  const d = new Date(value - new Date(value).getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 16)
}

export default function AcademyAdmin() {
  const [state, setState] = useState<State | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [courseId, setCourseId] = useState('')
  const [instructorEmail, setInstructorEmail] = useState('')
  const [classInstructorId, setClassInstructorId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startsAt, setStartsAt] = useState(() => localDateTime(Date.now() + 60 * 60 * 1000))
  const [endsAt, setEndsAt] = useState(() => localDateTime(Date.now() + 2 * 60 * 60 * 1000))

  const load = useCallback(async () => {
    if (!supabase) { setError('Tikora database connection is unavailable.'); setLoading(false); return }
    setLoading(true); setError('')
    const { data, error: rpcError } = await (supabase as any).rpc('admin_get_academy_control_state')
    if (rpcError) {
      setError(rpcError.message)
      setState(null)
    } else {
      const value = data as State
      setState({ settings: value.settings ?? defaults, courses: value.courses ?? [], sessions: value.sessions ?? [], instructors: value.instructors ?? [] })
      if (!courseId && value.courses?.length) setCourseId(value.courses[0].course_id)
    }
    setLoading(false)
  }, [courseId])

  useEffect(() => { void load() }, [load])

  async function run<T>(operation: () => Promise<{ data: T | null; error: { message: string } | null }>, message: string) {
    setBusy(true); setError(''); setNotice('')
    const result = await operation()
    if (result.error) setError(result.error.message)
    else { setNotice(message); await load() }
    setBusy(false)
  }

  async function saveSetting(key: keyof Settings, value: boolean) {
    if (!state || !supabase) return
    const next = { ...state.settings, [key]: value }
    await run(() => (supabase as any).rpc('admin_update_academy_controls', {
      p_academy_enabled: next.academy_enabled,
      p_maintenance_mode: next.maintenance_mode,
      p_enrollment_open: next.enrollment_open,
      p_live_classes_enabled: next.live_classes_enabled,
    }), 'Academy platform controls saved and audited.')
  }

  async function saveCourse(course: Course, key: 'is_published' | 'enrollment_open', value: boolean) {
    if (!supabase) return
    await run(() => (supabase as any).rpc('admin_upsert_academy_course_control', {
      p_course_id: course.course_id, p_title: course.title,
      p_is_published: key === 'is_published' ? value : course.is_published,
      p_enrollment_open: key === 'enrollment_open' ? value : course.enrollment_open,
    }), 'Course controls saved.')
  }

  async function assignInstructor(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !courseId || !instructorEmail.trim()) return
    await run(() => (supabase as any).rpc('admin_assign_academy_instructor_by_email', {
      p_course_id: courseId, p_email: instructorEmail.trim(), p_active: true,
    }), 'Instructor assigned to the selected course.')
    setInstructorEmail('')
  }

  async function removeInstructor(item: Instructor) {
    if (!supabase || !window.confirm('Remove this instructor from the course?')) return
    await run(() => (supabase as any).rpc('admin_assign_academy_instructor_by_email', {
      p_course_id: item.course_id, p_email: item.email, p_active: false,
    }), 'Instructor assignment removed.')
  }

  async function createClass(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !courseId || !title.trim()) return
    const start = new Date(startsAt), end = new Date(endsAt)
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setError('Choose a valid class start and end time.'); return
    }
    await run(() => (supabase as any).rpc('admin_create_academy_class_session', {
      p_course_id: courseId, p_title: title.trim(), p_description: description.trim(),
      p_starts_at: start.toISOString(), p_ends_at: end.toISOString(), p_instructor_id: classInstructorId || null,
    }), 'Live class scheduled. The instructor can open its classroom 15 minutes before start.')
    setTitle(''); setDescription('')
  }

  async function cancelClass(id: string) {
    if (!supabase || !window.confirm('Cancel this Academy class session? Learners will no longer be able to join.')) return
    await run(() => (supabase as any).rpc('admin_cancel_academy_class_session', { p_session_id: id }), 'Class session cancelled.')
  }

  if (loading && !state) return <section className="academy-admin"><div className="admin-loading">Loading Academy control centre…</div></section>
  return <section className="academy-admin">
    <header className="academy-admin-hero">
      <div><span className="admin-eyebrow">FIRST-PARTY FEATURE · STANDALONE PRODUCT</span><h2><TikoraIcon3D name="academy" size={32} /> Tikora Academy</h2><p>Control the independently deployed Academy, course availability, enrolment and virtual classrooms from one secure place.</p></div>
      <button type="button" onClick={() => void load()} disabled={busy}><TikoraIcon3D name="settings" size={17} /> Refresh</button>
    </header>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    <section className="academy-admin-panel">
      <div className="academy-admin-heading"><div><h3>Platform controls</h3><p>These switches are enforced by the Academy service, not just the interface.</p></div><span className="admin-status active">Shared TIKORA identity</span></div>
      {state && <>
        <Toggle label="Academy enabled" detail="Allow learners and instructors to access the Academy feature." checked={state.settings.academy_enabled} disabled={busy} onChange={v => void saveSetting('academy_enabled',v)} />
        <Toggle label="Maintenance mode" detail="Temporarily block learner access while administrators perform maintenance." checked={state.settings.maintenance_mode} disabled={busy} onChange={v => void saveSetting('maintenance_mode',v)} />
        <Toggle label="New enrolments" detail="Allow eligible learners to enrol in published courses." checked={state.settings.enrollment_open} disabled={busy || !state.settings.academy_enabled || state.settings.maintenance_mode} onChange={v => void saveSetting('enrollment_open',v)} />
        <Toggle label="Live classes" detail="Allow scheduled instructor-led sessions using the shared TIKORA LiveKit provider." checked={state.settings.live_classes_enabled} disabled={busy || !state.settings.academy_enabled || state.settings.maintenance_mode} onChange={v => void saveSetting('live_classes_enabled',v)} />
      </>}
    </section>
    <section className="academy-admin-panel">
      <div className="academy-admin-heading"><div><h3>Course publishing & enrolment</h3><p>Manage {state?.courses.length ?? 0} catalogue courses without editing their individual folders.</p></div><span className="admin-status">{state?.courses.length ?? 0} courses</span></div>
      <div className="academy-admin-course-list">{state?.courses.map(course => <article className="academy-admin-course" key={course.course_id}>
        <div><strong>{course.title}</strong><small><code>{course.course_id}</code></small></div>
        <Toggle label="Published" detail="Visible in the learner catalogue." checked={course.is_published} disabled={busy} onChange={v => void saveCourse(course,'is_published',v)} />
        <Toggle label="Enrolment open" detail="Learners can enrol." checked={course.enrollment_open} disabled={busy || !course.is_published || !state.settings.enrollment_open} onChange={v => void saveCourse(course,'enrollment_open',v)} />
      </article>)}</div>
    </section>
    <section className="academy-admin-panel">
      <div className="academy-admin-heading"><div><h3>Instructor access</h3><p>Assign trusted TIKORA accounts to teach individual Academy courses.</p></div><span className="admin-status">{state?.instructors.length ?? 0} assignments</span></div>
      <form className="academy-admin-class-form" onSubmit={assignInstructor}>
        <label>Course<select value={courseId} onChange={event => { setCourseId(event.target.value); setClassInstructorId('') }} required>{state?.courses.filter(course => course.is_published).map(course => <option key={course.course_id} value={course.course_id}>{course.title}</option>)}</select></label>
        <label>Instructor TIKORA email<input type="email" value={instructorEmail} onChange={event => setInstructorEmail(event.target.value)} required placeholder="teacher@example.com" /></label>
        <button type="submit" disabled={busy || !courseId}>Assign instructor</button>
      </form>
      <div className="academy-admin-sessions">{state?.instructors.map(item => <article className="academy-admin-session" key={item.course_id + item.user_id}>
        <div><strong>{item.display_name || item.username || item.email}</strong><small>{item.course_title} · {item.email}</small></div>
        <span className="admin-status active">Instructor</span>
        <button type="button" className="admin-row-action" disabled={busy} onClick={() => void removeInstructor(item)}>Remove</button>
      </article>)}</div>
    </section>
    <section className="academy-admin-panel">
      <div className="academy-admin-heading"><div><h3>Schedule an online class</h3><p>Create a real instructor-led classroom. A secure LiveKit room is provisioned when the instructor opens it.</p></div><TikoraIcon3D name="classroom" size={28} /></div>
      <form className="academy-admin-class-form" onSubmit={createClass}>
        <label>Course<select value={courseId} onChange={event => setCourseId(event.target.value)} required>{state?.courses.filter(course => course.is_published).map(course => <option key={course.course_id} value={course.course_id}>{course.title}</option>)}</select></label>
        <label>Instructor<select value={classInstructorId} onChange={event => setClassInstructorId(event.target.value)}><option value="">Current administrator</option>{state?.instructors.filter(item => item.course_id === courseId).map(item => <option key={item.user_id} value={item.user_id}>{item.display_name || item.username || item.email} · {item.email}</option>)}</select></label>
        <label>Class title<input value={title} onChange={event => setTitle(event.target.value)} minLength={3} maxLength={180} required placeholder="e.g. Introduction and live instructor Q&A" /></label>
        <label>Lesson notes<textarea value={description} onChange={event => setDescription(event.target.value)} maxLength={2000} rows={3} placeholder="Learning objectives, preparation and materials." /></label>
        <div className="academy-admin-datetime"><label>Starts<input type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} required /></label><label>Ends<input type="datetime-local" value={endsAt} onChange={event => setEndsAt(event.target.value)} required /></label></div>
        <button type="submit" disabled={busy || !state?.settings.academy_enabled || state.settings.maintenance_mode || !state.settings.live_classes_enabled || !state.courses.some(c => c.course_id===courseId && c.is_published)}>Schedule live class</button>
      </form>
    </section>
    <section className="academy-admin-panel">
      <div className="academy-admin-heading"><div><h3>Class timetable & attendance sessions</h3><p>Review upcoming and previous sessions. Cancellation is audited.</p></div></div>
      <div className="academy-admin-sessions">{state?.sessions.map(item => <article className="academy-admin-session" key={item.id}>
        <div><strong>{item.title}</strong><small>{item.course_title || item.course_id} · {new Date(item.starts_at).toLocaleString()}</small><small>{item.attended_participants ?? 0} attended · {Math.round((item.attendance_seconds ?? 0) / 60)} min recorded</small><small><code>{item.id}</code></small></div>
        <span className={'admin-status ' + item.status}>{item.status}</span>
        {['scheduled','live'].includes(item.status) && <button type="button" className="admin-row-action" disabled={busy} onClick={() => void cancelClass(item.id)}>Cancel</button>}
      </article>)}</div>
      {!state?.sessions.length && <div className="admin-empty">No class sessions have been scheduled.</div>}
    </section>
    <section className="academy-admin-provider-note"><strong>Provider boundary</strong><p>Academy remains independently hosted. It reuses TIKORA Supabase identity/database, the API service boundary and the existing LiveKit project. Provider credentials stay server-side; class rooms are namespaced and do not affect TIKORA LIVE or MeetWave.</p></section>
  </section>
}
