import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './modes-routines-center.css'

export type ModeSettings = {
  mute_tikora_sounds: boolean
  reduce_motion: boolean
  dim_interface: boolean
  auto_decline_calls: boolean
  auto_decline_message: string
}
type ModeRow = {
  id: string
  owner_id: string
  mode_key: string
  name: string
  description: string
  icon: string
  color: string
  settings: ModeSettings
  is_custom: boolean
  is_active: boolean
  activation_source: 'manual' | 'schedule'
  sort_order: number
}
type RoutineRow = {
  id: string
  owner_id: string
  mode_id: string
  name: string
  trigger_type: 'schedule' | 'manual'
  days_of_week: number[]
  start_time: string
  end_time: string
  timezone_name: string
  is_enabled: boolean
  priority: number
}
const defaultSettings: ModeSettings = {
  mute_tikora_sounds: false,
  reduce_motion: false,
  dim_interface: false,
  auto_decline_calls: false,
  auto_decline_message: '',
}
const presets = [
  { mode_key: 'sleep', name: 'Sleep', description: 'A quieter Tikora experience for rest and sleep.', icon: '☾', color: '#5965a9', sort_order: 10, settings: { ...defaultSettings, mute_tikora_sounds: true, reduce_motion: true, dim_interface: true } },
  { mode_key: 'theater', name: 'Theater', description: 'Keep Tikora quiet and visually restrained.', icon: '▣', color: '#8759aa', sort_order: 20, settings: { ...defaultSettings, mute_tikora_sounds: true, dim_interface: true } },
  { mode_key: 'driving', name: 'Driving', description: 'Reduce distractions while you are on the road.', icon: '⌁', color: '#b77b43', sort_order: 30, settings: { ...defaultSettings, mute_tikora_sounds: true, reduce_motion: true, auto_decline_calls: true, auto_decline_message: 'I’m driving right now. I’ll get back to you when it is safe.' } },
  { mode_key: 'exercise', name: 'Exercise', description: 'Keep the interface clear while you train.', icon: '✦', color: '#299c89', sort_order: 40, settings: { ...defaultSettings, reduce_motion: true } },
  { mode_key: 'relax', name: 'Relax', description: 'A softer, quieter Tikora session.', icon: '❋', color: '#5b9a9a', sort_order: 50, settings: { ...defaultSettings, mute_tikora_sounds: true, reduce_motion: true, dim_interface: true } },
  { mode_key: 'work', name: 'Work', description: 'Keep Tikora focused during work time.', icon: '▤', color: '#587eaa', sort_order: 60, settings: { ...defaultSettings, reduce_motion: true } },
]
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const weekdayNumbers: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
const timeValue = (value: string) => value.slice(0, 5)
const defaultTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

const routineIsActiveNow = (routine: RoutineRow, now: Date) => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: routine.timezone_name,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now)
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
    const weekday = weekdayNumbers[values.weekday]
    const current = values.hour + ':' + values.minute
    const start = timeValue(routine.start_time)
    const end = timeValue(routine.end_time)
    if (start < end) return routine.days_of_week.includes(weekday) && current >= start && current < end
    if (current >= start) return routine.days_of_week.includes(weekday)
    if (current < end) return routine.days_of_week.includes((weekday + 6) % 7)
    return false
  } catch {
    return false
  }
}

export default function ModesRoutinesCenter({
  session,
  showControls,
  onActiveModeChange,
  onNotify,
}: {
  session: Session | null
  showControls: boolean
  onActiveModeChange: (modeKey: string | null, settings: ModeSettings | null) => void
  onNotify: (message: string) => void
}) {
  const [modes, setModes] = useState<ModeRow[]>([])
  const [routines, setRoutines] = useState<RoutineRow[]>([])
  const [selectedModeId, setSelectedModeId] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [customOpen, setCustomOpen] = useState(false)
  const [customName, setCustomName] = useState('')
  const [routineOpen, setRoutineOpen] = useState(false)
  const [routineName, setRoutineName] = useState('')
  const [routineDays, setRoutineDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [routineStart, setRoutineStart] = useState('22:00')
  const [routineEnd, setRoutineEnd] = useState('07:00')
  const [routineTimezone, setRoutineTimezone] = useState(defaultTimezone())
  const modeChangeRef = useRef(onActiveModeChange)
  const sessionRef = useRef(session)
  modeChangeRef.current = onActiveModeChange
  sessionRef.current = session
  const selectedMode = modes.find((mode) => mode.id === selectedModeId) ?? modes[0] ?? null
  const activeMode = modes.find((mode) => mode.is_active) ?? null
  const activeSettings = activeMode ? { ...defaultSettings, ...(activeMode.settings ?? {}) } : null
  const selectedRoutines = routines.filter((routine) => routine.mode_id === selectedMode?.id)

  const refresh = useCallback(async () => {
    if (!supabase || !sessionRef.current) {
      setModes([])
      setRoutines([])
      modeChangeRef.current(null, null)
      return
    }
    setLoading(true)
    setError('')
    const ownerId = sessionRef.current.user.id
    try {
      let { data: modeData, error: modeError } = await supabase
        .from('tikora_modes')
        .select('*')
        .eq('owner_id', ownerId)
        .order('sort_order', { ascending: true })
      if (modeError) throw modeError
      if (!modeData?.length) {
        const seed = presets.map((mode) => ({
          ...mode,
          owner_id: ownerId,
          is_custom: false,
          is_active: false,
          activation_source: 'manual',
        }))
        const { error: seedError } = await supabase.from('tikora_modes').insert(seed)
        if (seedError && seedError.code !== '23505') throw seedError
        const refreshedModes = await supabase
          .from('tikora_modes')
          .select('*')
          .eq('owner_id', ownerId)
          .order('sort_order', { ascending: true })
        if (refreshedModes.error) throw refreshedModes.error
        modeData = refreshedModes.data
      }
      const nextModes = (modeData ?? []) as unknown as ModeRow[]
      setModes(nextModes)
      if (!selectedModeId && nextModes.length) setSelectedModeId(nextModes[0].id)
      const { data: routineData, error: routineError } = await supabase
        .from('tikora_mode_routines')
        .select('*')
        .eq('owner_id', ownerId)
        .order('priority', { ascending: true })
      if (routineError) throw routineError
      setRoutines((routineData ?? []) as RoutineRow[])
      const active = nextModes.find((mode) => mode.is_active)
      modeChangeRef.current(active?.mode_key ?? null, active ? { ...defaultSettings, ...(active.settings ?? {}) } : null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Modes and routines could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [selectedModeId])

  useEffect(() => { void refresh() }, [refresh, session?.user.id])

  const changeActiveMode = useCallback(async (mode: ModeRow | null, source: 'manual' | 'schedule' = 'manual') => {
    if (!supabase || !sessionRef.current || busy) return
    setBusy(true)
    setError('')
    try {
      const { error: modeError } = await supabase.rpc('set_tikora_active_mode', {
        p_mode_id: mode?.id ?? null,
        p_activation_source: source,
      })
      if (modeError) throw modeError
      await refresh()
      if (source === 'manual') onNotify(mode ? mode.name + ' mode activated.' : 'Tikora mode turned off.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Mode could not be changed.')
    } finally {
      setBusy(false)
    }
  }, [busy, onNotify, refresh])

  const evaluateRoutines = useCallback(async () => {
    if (!supabase || !sessionRef.current || !modes.length || !routines.length || busy) return
    const current = modes.find((mode) => mode.is_active) ?? null
    if (current?.activation_source === 'manual') return
    const now = new Date()
    const matching = routines
      .filter((routine) => routine.is_enabled && routine.trigger_type === 'schedule' && routineIsActiveNow(routine, now))
      .sort((a, b) => a.priority - b.priority)
    const nextRoutine = matching[0] ?? null
    if (nextRoutine) {
      const nextMode = modes.find((mode) => mode.id === nextRoutine.mode_id)
      if (nextMode && (current?.id !== nextMode.id || current.activation_source !== 'schedule')) {
        await changeActiveMode(nextMode, 'schedule')
      }
    } else if (current?.activation_source === 'schedule') {
      await changeActiveMode(null, 'schedule')
    }
  }, [busy, changeActiveMode, modes, routines])

  useEffect(() => {
    void evaluateRoutines()
    const interval = window.setInterval(() => { void evaluateRoutines() }, 30_000)
    return () => window.clearInterval(interval)
  }, [evaluateRoutines])

  const updateModeSettings = async (mode: ModeRow, key: keyof ModeSettings, value: boolean | string) => {
    if (!supabase || !session || busy) return
    const nextSettings = { ...defaultSettings, ...(mode.settings ?? {}), [key]: value }
    setBusy(true)
    setError('')
    try {
      const { error: updateError } = await supabase.from('tikora_modes').update({
        settings: nextSettings,
        updated_at: new Date().toISOString(),
      }).eq('owner_id', session.user.id).eq('id', mode.id)
      if (updateError) throw updateError
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Mode settings could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const createCustomMode = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || !session || busy || !customName.trim()) return
    setBusy(true)
    setError('')
    const modeKey = 'custom_' + Date.now().toString(36)
    try {
      const { error: createError } = await supabase.from('tikora_modes').insert({
        owner_id: session.user.id,
        mode_key: modeKey,
        name: customName.trim(),
        description: 'A custom Tikora mode.',
        icon: '✧',
        color: '#8769c9',
        settings: defaultSettings,
        is_custom: true,
        sort_order: 1000,
      })
      if (createError) throw createError
      setCustomName('')
      setCustomOpen(false)
      await refresh()
      onNotify('Custom mode created.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Custom mode could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const deleteCustomMode = async (mode: ModeRow) => {
    if (!supabase || !session || busy || !mode.is_custom) return
    if (!window.confirm('Delete ' + mode.name + ' and its routines?')) return
    setBusy(true)
    try {
      if (mode.is_active) await supabase.rpc('set_tikora_active_mode', { p_mode_id: null, p_activation_source: 'manual' })
      const { error: deleteError } = await supabase.from('tikora_modes').delete().eq('owner_id', session.user.id).eq('id', mode.id)
      if (deleteError) throw deleteError
      await refresh()
      onNotify('Custom mode deleted.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Custom mode could not be deleted.')
    } finally {
      setBusy(false)
    }
  }

  const createRoutine = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || !session || !selectedMode || busy || !routineName.trim() || !routineDays.length) return
    if (routineStart === routineEnd) {
      setError('Choose different start and end times for the routine.')
      return
    }
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: routineTimezone })
    } catch {
      setError('Enter a valid time zone such as America/Jamaica.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { error: createError } = await supabase.from('tikora_mode_routines').insert({
        owner_id: session.user.id,
        mode_id: selectedMode.id,
        name: routineName.trim(),
        trigger_type: 'schedule',
        days_of_week: routineDays,
        start_time: routineStart,
        end_time: routineEnd,
        timezone_name: routineTimezone,
      })
      if (createError) throw createError
      setRoutineName('')
      setRoutineOpen(false)
      await refresh()
      onNotify('Scheduled routine saved. It runs while Tikora is open.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Routine could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const updateRoutine = async (routine: RoutineRow, changes: Partial<RoutineRow>) => {
    if (!supabase || !session || busy) return
    setBusy(true)
    try {
      const { error: updateError } = await supabase.from('tikora_mode_routines').update({
        ...changes,
        updated_at: new Date().toISOString(),
      }).eq('owner_id', session.user.id).eq('id', routine.id)
      if (updateError) throw updateError
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Routine could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  const removeRoutine = async (routine: RoutineRow) => {
    if (!supabase || !session || busy) return
    if (!window.confirm('Delete routine ' + routine.name + '?')) return
    setBusy(true)
    try {
      const { error: deleteError } = await supabase.from('tikora_mode_routines').delete().eq('owner_id', session.user.id).eq('id', routine.id)
      if (deleteError) throw deleteError
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Routine could not be deleted.')
    } finally {
      setBusy(false)
    }
  }

  const dayToggle = (day: number) => setRoutineDays((current) =>
    current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort(),
  )

  if (!showControls) return null
  if (!session) return <section className="panel-card modes-signin"><h2>Sign in to manage Modes & Routines</h2><p>Your mode preferences are saved to your Tikora account.</p></section>

  return (
    <div className="modes-routines-center page-stack">
      <header className="modes-routines-heading">
        <div><span className="eyebrow">TIKORA PERSONALIZATION</span><h1>Modes &amp; Routines</h1><p>Switch your Tikora experience for rest, driving, work, exercise and custom routines.</p></div>
        <button type="button" className="button button-outline" onClick={() => setCustomOpen((value) => !value)}>＋ Create mode</button>
      </header>

      {error && <div className="modes-error" role="alert">{error}</div>}
      <section className="modes-active-banner panel-card">
        <span className="modes-active-icon">{activeMode?.icon ?? '◌'}</span>
        <div><span className="eyebrow">CURRENT TIKORA MODE</span><strong>{activeMode?.name ?? 'Standard'}</strong><small>{activeMode ? activeMode.activation_source === 'schedule' ? 'Activated by a scheduled routine' : 'Activated manually' : 'No special mode is active'}</small></div>
        {activeMode && <button type="button" className="button button-soft" disabled={busy} onClick={() => void changeActiveMode(null)}>Turn off</button>}
      </section>

      {loading && !modes.length ? <div className="panel-card modes-loading">Loading your modes…</div> : <section className="modes-grid">
        {modes.map((mode) => (
          <article key={mode.id} className={mode.is_active ? 'mode-card active' : 'mode-card'} style={{ ['--mode-color' as string]: mode.color }}>
            <button type="button" className="mode-card-main" onClick={() => setSelectedModeId(mode.id)} aria-pressed={selectedMode?.id === mode.id}>
              <span className="mode-card-icon">{mode.icon}</span>
              <strong>{mode.name}</strong>
              <small>{mode.description}</small>
              <span className="mode-card-status">{mode.is_active ? 'Active' : mode.is_custom ? 'Custom' : 'Ready'}</span>
            </button>
            <button type="button" className="button button-soft mode-activate" disabled={busy} onClick={() => void changeActiveMode(mode.is_active ? null : mode)}>{mode.is_active ? 'Active' : 'Activate'}</button>
          </article>
        ))}
      </section>}

      {selectedMode && <section className="panel-card modes-settings-panel">
        <header><div><span className="eyebrow">MODE CONTROLS</span><h2>{selectedMode.name}</h2><p>These controls change Tikora’s interface and in-app behavior only.</p></div>{selectedMode.is_custom && <button type="button" className="button button-soft danger" onClick={() => void deleteCustomMode(selectedMode)}>Delete mode</button>}</header>
        <div className="mode-setting-list">
          <label><span><strong>Silence Tikora feedback sounds</strong><small>Mute interface confirmation and notification feedback sounds while this mode is active.</small></span><input type="checkbox" checked={Boolean(selectedMode.settings?.mute_tikora_sounds)} disabled={busy} onChange={(event) => void updateModeSettings(selectedMode, 'mute_tikora_sounds', event.target.checked)} /></label>
          <label><span><strong>Reduce motion</strong><small>Reduce interface animation and transitions across Tikora.</small></span><input type="checkbox" checked={Boolean(selectedMode.settings?.reduce_motion)} disabled={busy} onChange={(event) => void updateModeSettings(selectedMode, 'reduce_motion', event.target.checked)} /></label>
          <label><span><strong>Dim Tikora interface</strong><small>Apply a gentle app-level dim overlay. This does not change Android screen brightness.</small></span><input type="checkbox" checked={Boolean(selectedMode.settings?.dim_interface)} disabled={busy} onChange={(event) => void updateModeSettings(selectedMode, 'dim_interface', event.target.checked)} /></label>
          <label><span><strong>Automatically decline incoming Tikora calls</strong><small>Decline one-to-one and group calls with your message while this mode is active.</small></span><input type="checkbox" checked={Boolean(selectedMode.settings?.auto_decline_calls)} disabled={busy} onChange={(event) => void updateModeSettings(selectedMode, 'auto_decline_calls', event.target.checked)} /></label>
          <label className="mode-auto-reply"><span><strong>Automatic decline message</strong><small>Shown to the person calling when auto-decline is enabled.</small></span><textarea rows={2} maxLength={180} value={selectedMode.settings?.auto_decline_message ?? ''} disabled={busy} onChange={(event) => void updateModeSettings(selectedMode, 'auto_decline_message', event.target.value)} placeholder="I’m busy right now. I’ll get back to you." /></label>
        </div>
      </section>}

      {customOpen && <section className="panel-card mode-create-panel"><form onSubmit={createCustomMode}><label>Custom mode name<input value={customName} onChange={(event) => setCustomName(event.target.value)} maxLength={80} placeholder="Name your mode" /></label><button type="submit" className="button button-primary" disabled={!customName.trim() || busy}>Create custom mode</button></form></section>}

      {selectedMode && <section className="panel-card routines-panel">
        <header><div><span className="eyebrow">AUTOMATION</span><h2>Routines for {selectedMode.name}</h2><p>Schedules switch the active Tikora mode while the app is running.</p></div><button type="button" className="button button-outline" onClick={() => setRoutineOpen((value) => !value)}>＋ Add routine</button></header>
        {selectedRoutines.length === 0 ? <p className="routine-empty">No routines saved for this mode yet.</p> : selectedRoutines.map((routine) => (
          <div className="routine-row" key={routine.id}>
            <div><strong>{routine.name}</strong><small>{routine.days_of_week.map((day) => weekdays[day]).join(', ')} · {timeValue(routine.start_time)}–{timeValue(routine.end_time)} · {routine.timezone_name}</small><small>{routine.is_enabled ? 'Schedule enabled' : 'Paused'}</small></div>
            <label className="routine-enable"><span className="sr-only">Enable routine</span><input type="checkbox" checked={routine.is_enabled} onChange={(event) => void updateRoutine(routine, { is_enabled: event.target.checked })} /></label>
            <button type="button" className="button button-soft" disabled={busy} onClick={() => void removeRoutine(routine)}>Delete</button>
          </div>
        ))}
        {routineOpen && <form className="routine-create-form" onSubmit={createRoutine}>
          <label>Routine name<input value={routineName} onChange={(event) => setRoutineName(event.target.value)} maxLength={100} placeholder="Weeknight sleep schedule" required /></label>
          <div className="routine-days">{weekdays.map((day, index) => <button type="button" key={day} className={routineDays.includes(index) ? 'active' : ''} aria-pressed={routineDays.includes(index)} onClick={() => dayToggle(index)}>{day}</button>)}</div>
          <div className="routine-time-fields"><label>Start<input type="time" value={routineStart} onChange={(event) => setRoutineStart(event.target.value)} required /></label><label>End<input type="time" value={routineEnd} onChange={(event) => setRoutineEnd(event.target.value)} required /></label></div>
          <label>Time zone<input value={routineTimezone} onChange={(event) => setRoutineTimezone(event.target.value)} placeholder="America/Jamaica" required /></label>
          <footer><button type="button" className="button button-soft" onClick={() => setRoutineOpen(false)}>Cancel</button><button type="submit" className="button button-primary" disabled={!routineName.trim() || !routineDays.length || busy}>Save routine</button></footer>
        </form>}
      </section>}

      <section className="modes-capability-note panel-card"><strong>What schedules can control</strong><p>Schedules and modes change Tikora’s own app experience while it is open. They do not silently switch Android Wi-Fi, Bluetooth, Airplane Mode, global notification volume, system DND or lock-screen security. Android may pause scheduled app work when Tikora is closed or restricted in the background.</p></section>
    </div>
  )
}
