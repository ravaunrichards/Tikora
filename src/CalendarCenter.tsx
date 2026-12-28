import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './calendar-center.css'

type CalendarRow = {
  id: string
  owner_id: string
  name: string
  description: string
  color: string
  timezone_name: string
  sharing_mode: 'private' | 'shared'
  created_at: string
  updated_at: string
}
type CalendarMember = {
  id: string
  calendar_id: string
  user_id: string
  invited_by: string | null
  member_role: 'owner' | 'editor' | 'viewer'
  status: 'invited' | 'accepted' | 'declined' | 'removed'
}
type CalendarEventRow = {
  id: string
  calendar_id: string
  created_by: string
  title: string
  description: string
  location: string
  starts_at: string
  ends_at: string
  timezone_name: string
  is_all_day: boolean
  visibility: 'private' | 'calendar_members'
  category: 'personal' | 'work' | 'family' | 'health' | 'school' | 'social' | 'travel' | 'other'
  recurrence_frequency: 'daily' | 'weekly' | 'monthly' | 'yearly' | null
  recurrence_interval: number
  recurrence_until: string | null
  reminder_minutes: number[]
  created_at: string
  updated_at: string
}
type CalendarPeer = { id: string; name: string }
type CalendarView = 'month' | 'week' | 'day' | 'agenda'
type EventDraft = {
  title: string
  description: string
  location: string
  starts_at: string
  ends_at: string
  is_all_day: boolean
  visibility: 'private' | 'calendar_members'
  category: CalendarEventRow['category']
  recurrence_frequency: '' | 'daily' | 'weekly' | 'monthly' | 'yearly'
  recurrence_interval: number
  recurrence_until: string
  reminder_minutes: number
}
const categories: Array<{ value: CalendarEventRow['category']; label: string }> = [
  { value: 'personal', label: 'Personal' },
  { value: 'work', label: 'Work' },
  { value: 'family', label: 'Family' },
  { value: 'health', label: 'Health' },
  { value: 'school', label: 'School' },
  { value: 'social', label: 'Social' },
  { value: 'travel', label: 'Travel' },
  { value: 'other', label: 'Other' },
]
const normalizeTimeZone = (timeZone: string) => {
  const candidate = timeZone?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate })
    return candidate
  } catch {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  }
}
const dateTimeInputInZone = (date: Date, timeZone: string) => {
  const safeTimeZone = normalizeTimeZone(timeZone)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return values.year + '-' + values.month + '-' + values.day + 'T' + values.hour + ':' + values.minute
}
const dateTimeInputToUtc = (value: string, timeZone: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) throw new Error('Enter a valid date and time.')
  const safeTimeZone = normalizeTimeZone(timeZone)
  const target = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]))
  let timestamp = target
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: safeTimeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(timestamp))
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
    const projected = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute))
    timestamp += target - projected
  }
  return new Date(timestamp)
}
const dateInput = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}
const dateKeyInZone = (date: Date, timeZone: string) => {
  const safeTimeZone = normalizeTimeZone(timeZone)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return values.year + '-' + values.month + '-' + values.day
}
const addRecurrence = (date: Date, frequency: NonNullable<CalendarEventRow['recurrence_frequency']>, interval: number) => {
  const next = new Date(date)
  if (frequency === 'daily') next.setDate(next.getDate() + interval)
  if (frequency === 'weekly') next.setDate(next.getDate() + interval * 7)
  if (frequency === 'monthly') {
    const day = next.getDate()
    next.setDate(1)
    next.setMonth(next.getMonth() + interval)
    next.setDate(Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
  }
  if (frequency === 'yearly') {
    const month = next.getMonth()
    const day = next.getDate()
    next.setDate(1)
    next.setFullYear(next.getFullYear() + interval)
    next.setMonth(month)
    next.setDate(Math.min(day, new Date(next.getFullYear(), month + 1, 0).getDate()))
  }
  return next
}
const formatDate = (date: Date, timeZone: string, options: Intl.DateTimeFormatOptions = {}) => {
  if (!Number.isFinite(date.getTime())) return 'Invalid date'
  return new Intl.DateTimeFormat(undefined, { timeZone: normalizeTimeZone(timeZone), ...options }).format(date)
}
const makeEmptyDraft = (calendar?: CalendarRow): EventDraft => {
  const start = new Date()
  start.setMinutes(Math.ceil(start.getMinutes() / 5) * 5, 0, 0)
  const end = new Date(start.getTime() + 60 * 60 * 1000)
  return {
    title: '',
    description: '',
    location: '',
    starts_at: dateTimeInputInZone(start, calendar?.timezone_name || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'),
    ends_at: dateTimeInputInZone(end, calendar?.timezone_name || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'),
    is_all_day: false,
    visibility: calendar?.sharing_mode === 'shared' ? 'calendar_members' : 'private',
    category: 'personal',
    recurrence_frequency: '',
    recurrence_interval: 1,
    recurrence_until: '',
    reminder_minutes: 10,
  }
}
const escapeIcs = (value: string) => value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
const makeIcsDate = (value: string) => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const makeIcsDay = (value: string, timeZone: string) => dateKeyInZone(new Date(value), timeZone).replace(/-/g, '')
const expandEvents = (events: CalendarEventRow[], rangeStart: Date, rangeEnd: Date) => {
  const result: Array<CalendarEventRow & { occurrence_id: string; occurrence_start: string; occurrence_end: string }> = []
  for (const event of events) {
    const baseStart = new Date(event.starts_at)
    const baseEnd = new Date(event.ends_at)
    const duration = baseEnd.getTime() - baseStart.getTime()
    if (!Number.isFinite(baseStart.getTime()) || !Number.isFinite(baseEnd.getTime()) || duration <= 0) continue
    if (!event.recurrence_frequency) {
      if (baseStart < rangeEnd && baseEnd > rangeStart) result.push({ ...event, occurrence_id: event.id, occurrence_start: event.starts_at, occurrence_end: event.ends_at })
      continue
    }
    let occurrence = new Date(baseStart)
    const interval = event.recurrence_interval || 1
    if (occurrence < rangeStart) {
      const dayDelta = Math.max(0, Math.floor((rangeStart.getTime() - occurrence.getTime()) / 86400000))
      const monthDelta = Math.max(0, (rangeStart.getFullYear() - occurrence.getFullYear()) * 12 + rangeStart.getMonth() - occurrence.getMonth())
      const yearDelta = Math.max(0, rangeStart.getFullYear() - occurrence.getFullYear())
      const jumps = event.recurrence_frequency === 'daily'
        ? Math.max(0, Math.floor(dayDelta / interval) - 1)
        : event.recurrence_frequency === 'weekly'
          ? Math.max(0, Math.floor(dayDelta / (7 * interval)) - 1)
          : event.recurrence_frequency === 'monthly'
            ? Math.max(0, Math.floor(monthDelta / interval) - 1)
            : Math.max(0, Math.floor(yearDelta / interval) - 1)
      for (let jump = 0; jump < jumps; jump += 1) occurrence = addRecurrence(occurrence, event.recurrence_frequency, interval)
    }
    let count = 0
    while (occurrence < rangeEnd && count < 1000) {
      if (event.recurrence_until && dateKeyInZone(occurrence, event.timezone_name) > event.recurrence_until) break
      const end = new Date(occurrence.getTime() + duration)
      if (occurrence < rangeEnd && end > rangeStart) {
        result.push({
          ...event,
          occurrence_id: event.id + ':' + occurrence.toISOString(),
          occurrence_start: occurrence.toISOString(),
          occurrence_end: end.toISOString(),
        })
      }
      occurrence = addRecurrence(occurrence, event.recurrence_frequency, interval)
      count += 1
    }
  }
  return result.sort((a, b) => a.occurrence_start.localeCompare(b.occurrence_start))
}

export default function CalendarCenter({
  session,
  peers,
  onNotify,
}: {
  session: Session | null
  peers: CalendarPeer[]
  onNotify: (message: string) => void
}) {
  const [calendars, setCalendars] = useState<CalendarRow[]>([])
  const [members, setMembers] = useState<CalendarMember[]>([])
  const [events, setEvents] = useState<CalendarEventRow[]>([])
  const [selectedCalendarId, setSelectedCalendarId] = useState('')
  const [view, setView] = useState<CalendarView>('month')
  const [focusDate, setFocusDate] = useState(() => new Date())
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [calendarName, setCalendarName] = useState('')
  const [calendarDescription, setCalendarDescription] = useState('')
  const [calendarColor, setCalendarColor] = useState('#8b7cf6')
  const [calendarTimezone, setCalendarTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
  const [calendarCreateOpen, setCalendarCreateOpen] = useState(false)
  const [eventEditorOpen, setEventEditorOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<CalendarEventRow | null>(null)
  const [eventDraft, setEventDraft] = useState<EventDraft>(makeEmptyDraft())
  const [shareOpen, setShareOpen] = useState(false)
  const [shareUserId, setShareUserId] = useState('')
  const [shareRole, setShareRole] = useState<'viewer' | 'editor'>('viewer')
  const [search, setSearch] = useState('')
  const db = supabase
  const userId = session?.user.id ?? null
  const refreshRequestRef = useRef(0)
  const selectedCalendarIdRef = useRef(selectedCalendarId)

  useEffect(() => {
    selectedCalendarIdRef.current = selectedCalendarId
  }, [selectedCalendarId])

  const selectedCalendar = calendars.find((calendar) => calendar.id === selectedCalendarId) ?? calendars[0] ?? null
  const timeZone = selectedCalendar?.timezone_name || calendarTimezone || 'UTC'

  const getRange = useCallback(() => {
    if (view === 'day') {
      const start = new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate())
      return { start, end: new Date(start.getTime() + 86400000) }
    }
    if (view === 'week') {
      const start = new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate())
      start.setDate(start.getDate() - start.getDay())
      return { start, end: new Date(start.getTime() + 7 * 86400000) }
    }
    if (view === 'agenda') {
      const start = new Date(focusDate.getFullYear(), focusDate.getMonth(), focusDate.getDate())
      return { start, end: new Date(start.getTime() + 30 * 86400000) }
    }
    const first = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1)
    const start = new Date(first)
    start.setDate(start.getDate() - start.getDay())
    return { start, end: new Date(start.getTime() + 42 * 86400000) }
  }, [focusDate, view])

  const refresh = useCallback(async () => {
    const requestId = ++refreshRequestRef.current
    if (!db || !userId) {
      setCalendars([])
      setMembers([])
      setEvents([])
      selectedCalendarIdRef.current = ''
      setSelectedCalendarId('')
      setError('')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const { data: calendarData, error: calendarError } = await db
        .from('tikora_calendars')
        .select('*')
        .order('created_at', { ascending: true })
      if (calendarError) throw calendarError
      if (requestId !== refreshRequestRef.current) return

      const nextCalendars = (calendarData ?? []) as CalendarRow[]
      setCalendars(nextCalendars)
      const currentSelectedId = selectedCalendarIdRef.current
      const nextSelectedId = nextCalendars.some((calendar) => calendar.id === currentSelectedId)
        ? currentSelectedId
        : nextCalendars[0]?.id ?? ''
      if (nextSelectedId !== currentSelectedId) {
        selectedCalendarIdRef.current = nextSelectedId
        setSelectedCalendarId(nextSelectedId)
      }

      if (!nextCalendars.length) {
        setMembers([])
        setEvents([])
        return
      }

      const calendarIds = nextCalendars.map((calendar) => calendar.id)
      const [memberResult, eventResult] = await Promise.all([
        db.from('tikora_calendar_members')
          .select('*')
          .in('calendar_id', calendarIds),
        db.from('tikora_calendar_events')
          .select('*')
          .in('calendar_id', calendarIds)
          .order('starts_at', { ascending: true })
          .limit(500),
      ])
      if (memberResult.error) throw memberResult.error
      if (eventResult.error) throw eventResult.error
      if (requestId !== refreshRequestRef.current) return
      setMembers((memberResult.data ?? []) as CalendarMember[])
      setEvents((eventResult.data ?? []) as CalendarEventRow[])
    } catch (cause) {
      if (requestId === refreshRequestRef.current) {
        setError(cause instanceof Error ? cause.message : 'Calendar data could not be loaded.')
      }
    } finally {
      if (requestId === refreshRequestRef.current) setLoading(false)
    }
  }, [db, userId])

  useEffect(() => { void refresh() }, [refresh])

  useEffect(() => {
    if (!db || !userId) return
    let cancelled = false
    const channel = db.channel('tikora-calendar-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_calendars' }, () => { if (!cancelled) void refresh() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_calendar_members' }, () => { if (!cancelled) void refresh() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_calendar_events' }, () => { if (!cancelled) void refresh() })
      .subscribe()
    return () => { cancelled = true; void db.removeChannel(channel) }
  }, [db, refresh, userId])

  const range = getRange()
  const displayedEvents = useMemo(() => {
    const filtered = events.filter((event) =>
      (!selectedCalendarId || event.calendar_id === selectedCalendarId) &&
      (!search.trim() || (event.title + ' ' + event.description + ' ' + event.location).toLowerCase().includes(search.trim().toLowerCase())),
    )
    return expandEvents(filtered, range.start, range.end)
  }, [events, range.end, range.start, search, selectedCalendarId])

  const invitations = members.filter((member) => member.user_id === session?.user.id && member.status === 'invited')
  const selectedCalendarMembers = members.filter((member) => member.calendar_id === selectedCalendar?.id)
  const currentMembership = selectedCalendarMembers.find((member) => member.user_id === session?.user.id)
  const canManageCalendar = Boolean(selectedCalendar && (selectedCalendar.owner_id === session?.user.id || (currentMembership?.member_role === 'editor' && currentMembership.status === 'accepted')))
  const dateCells = useMemo(() => {
    const first = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1, 12)
    const gridStart = new Date(first)
    gridStart.setDate(gridStart.getDate() - gridStart.getDay())
    const count = view === 'month' ? 42 : view === 'week' ? 7 : view === 'day' ? 1 : 14
    const result: Date[] = []
    for (let index = 0; index < count; index += 1) {
      const day = new Date(gridStart)
      if (view === 'week') {
        day.setTime(range.start.getTime())
      } else if (view === 'day') {
        day.setTime(range.start.getTime())
      } else if (view === 'agenda') {
        day.setTime(range.start.getTime())
      }
      day.setDate(day.getDate() + index)
      result.push(day)
    }
    return result
  }, [focusDate, range.start, view])

  const openNewEvent = (date?: Date) => {
    if (!selectedCalendar) {
      setError('Create a calendar before adding an event.')
      return
    }
    const draft = makeEmptyDraft(selectedCalendar)
    if (date) {
      const day = dateKeyInZone(date, selectedCalendar.timezone_name)
      const start = dateTimeInputToUtc(day + 'T09:00', selectedCalendar.timezone_name)
      const end = new Date(start.getTime() + 3600000)
      draft.starts_at = dateTimeInputInZone(start, selectedCalendar.timezone_name)
      draft.ends_at = dateTimeInputInZone(end, selectedCalendar.timezone_name)
    }
    setEditingEvent(null)
    setEventDraft(draft)
    setError('')
    setEventEditorOpen(true)
  }

  const openEditEvent = (event: CalendarEventRow) => {
    const start = new Date(event.starts_at)
    const end = new Date(event.ends_at)
    setEditingEvent(event)
    setEventDraft({
      title: event.title,
      description: event.description,
      location: event.location,
      starts_at: dateTimeInputInZone(start, event.timezone_name),
      ends_at: dateTimeInputInZone(end, event.timezone_name),
      is_all_day: event.is_all_day,
      visibility: event.visibility,
      category: event.category,
      recurrence_frequency: event.recurrence_frequency ?? '',
      recurrence_interval: event.recurrence_interval || 1,
      recurrence_until: event.recurrence_until ?? '',
      reminder_minutes: event.reminder_minutes?.[0] ?? 10,
    })
    setError('')
    setEventEditorOpen(true)
  }

  const saveCalendar = async (event: FormEvent) => {
    event.preventDefault()
    if (!db || !session || busy || !calendarName.trim()) return
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: calendarTimezone.trim() || 'UTC' })
    } catch {
      setError('Enter a valid time zone such as America/Jamaica or America/New_York.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { error: insertError } = await db.from('tikora_calendars').insert({
        owner_id: session.user.id,
        name: calendarName.trim(),
        description: calendarDescription.trim(),
        color: calendarColor,
        timezone_name: calendarTimezone.trim() || 'UTC',
        sharing_mode: 'private',
      })
      if (insertError) throw insertError
      setCalendarCreateOpen(false)
      setCalendarName('')
      setCalendarDescription('')
      await refresh()
      onNotify('Calendar created. It is private until you choose to share it.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Calendar could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const saveEvent = async (event: FormEvent) => {
    event.preventDefault()
    if (!db || !session || busy || !selectedCalendar) return
    if (!eventDraft.title.trim()) {
      setError('Enter an event title.')
      return
    }
    let startsAt: Date
    let endsAt: Date
    try {
      startsAt = dateTimeInputToUtc(eventDraft.starts_at, selectedCalendar.timezone_name)
      endsAt = dateTimeInputToUtc(eventDraft.ends_at, selectedCalendar.timezone_name)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Choose a valid date and time.')
      return
    }
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
      setError('Choose a valid event end time after its start time.')
      return
    }
    setBusy(true)
    setError('')
    const payload = {
      calendar_id: selectedCalendar.id,
      created_by: session.user.id,
      title: eventDraft.title.trim(),
      description: eventDraft.description.trim(),
      location: eventDraft.location.trim(),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      timezone_name: selectedCalendar.timezone_name,
      is_all_day: eventDraft.is_all_day,
      visibility: eventDraft.visibility,
      category: eventDraft.category,
      recurrence_frequency: eventDraft.recurrence_frequency || null,
      recurrence_interval: eventDraft.recurrence_interval,
      recurrence_until: eventDraft.recurrence_frequency ? eventDraft.recurrence_until || null : null,
      reminder_minutes: [eventDraft.reminder_minutes],
      updated_at: new Date().toISOString(),
    }
    try {
      const result = editingEvent
        ? await db.from('tikora_calendar_events').update(payload).eq('id', editingEvent.id)
        : await db.from('tikora_calendar_events').insert(payload)
      if (result.error) throw result.error
      setEventEditorOpen(false)
      setEditingEvent(null)
      await refresh()
      onNotify(editingEvent ? 'Event updated.' : 'Event saved to your calendar.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Event could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const deleteEvent = async (event: CalendarEventRow) => {
    if (!db || busy) return
    if (!window.confirm('Delete ' + event.title + '?')) return
    setBusy(true)
    setError('')
    try {
      const { error: deleteError } = await db.from('tikora_calendar_events').delete().eq('id', event.id)
      if (deleteError) throw deleteError
      await refresh()
      onNotify('Event deleted.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Event could not be deleted.')
    } finally {
      setBusy(false)
    }
  }

  const respondToInvitation = async (calendarId: string, action: 'accept' | 'decline') => {
    if (!db || busy) return
    setBusy(true)
    try {
      const { error: respondError } = await db.rpc('respond_tikora_calendar_invitation', {
        p_calendar_id: calendarId,
        p_action: action,
      })
      if (respondError) throw respondError
      await refresh()
      onNotify(action === 'accept' ? 'Shared calendar added.' : 'Calendar invitation declined.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Calendar invitation could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  const removeCalendarMember = async (member: CalendarMember) => {
    if (!db || busy || !selectedCalendar || selectedCalendar.owner_id !== session?.user.id) return
    const memberName = peers.find((peer) => peer.id === member.user_id)?.name ?? 'this member'
    if (!window.confirm('Remove ' + memberName + ' from ' + selectedCalendar.name + '?')) return
    setBusy(true)
    setError('')
    try {
      const { error: removeError } = await db.rpc('remove_tikora_calendar_member', {
        p_calendar_id: selectedCalendar.id,
        p_user_id: member.user_id,
      })
      if (removeError) throw removeError
      await refresh()
      onNotify('Calendar access removed for ' + memberName + '.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Calendar member could not be removed.')
    } finally {
      setBusy(false)
    }
  }

  const invitePeer = async (event: FormEvent) => {
    event.preventDefault()
    if (!db || !selectedCalendar || busy || !shareUserId || selectedCalendar.owner_id !== session?.user.id) return
    setBusy(true)
    try {
      const { error: inviteError } = await db.rpc('invite_tikora_calendar_member', {
        p_calendar_id: selectedCalendar.id,
        p_user_id: shareUserId,
        p_member_role: shareRole,
      })
      if (inviteError) throw inviteError
      setShareUserId('')
      await refresh()
      onNotify('Calendar invitation sent.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Calendar invitation could not be sent.')
    } finally {
      setBusy(false)
    }
  }

  const exportCalendar = () => {
    if (!selectedCalendar) return
    const selectedEvents = events.filter((event) => event.calendar_id === selectedCalendar.id)
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Tikora//Calendar//EN',
      'CALSCALE:GREGORIAN',
      ...selectedEvents.flatMap((event) => [
        'BEGIN:VEVENT',
        'UID:' + event.id + '@tikora',
        'DTSTAMP:' + makeIcsDate(event.created_at),
        (event.is_all_day ? 'DTSTART;VALUE=DATE:' + makeIcsDay(event.starts_at, event.timezone_name) : 'DTSTART:' + makeIcsDate(event.starts_at)),
        (event.is_all_day ? 'DTEND;VALUE=DATE:' + makeIcsDay(event.ends_at, event.timezone_name) : 'DTEND:' + makeIcsDate(event.ends_at)),
        'SUMMARY:' + escapeIcs(event.title),
        'DESCRIPTION:' + escapeIcs(event.description),
        'LOCATION:' + escapeIcs(event.location),
        ...(event.recurrence_frequency ? ['RRULE:FREQ=' + event.recurrence_frequency.toUpperCase() + ';INTERVAL=' + event.recurrence_interval + (event.recurrence_until ? ';UNTIL=' + makeIcsDate(new Date(event.recurrence_until + 'T23:59:59Z').toISOString()) : '')] : []),
        'END:VEVENT',
      ]),
      'END:VCALENDAR',
    ]
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = selectedCalendar.name.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase() + '.ics'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const movePeriod = (direction: number) => {
    const next = new Date(focusDate)
    if (view === 'month') next.setMonth(next.getMonth() + direction)
    else if (view === 'week') next.setDate(next.getDate() + 7 * direction)
    else next.setDate(next.getDate() + (view === 'day' ? 1 : 14) * direction)
    setFocusDate(next)
  }

  const titleText = view === 'month'
    ? formatDate(focusDate, timeZone, { month: 'long', year: 'numeric' })
    : view === 'day'
      ? formatDate(focusDate, timeZone, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
      : view === 'week'
        ? formatDate(range.start, timeZone, { month: 'short', day: 'numeric' }) + ' – ' + formatDate(new Date(range.end.getTime() - 1), timeZone, { month: 'short', day: 'numeric', year: 'numeric' })
        : 'Next 14 days'

  const eventCard = (event: CalendarEventRow & { occurrence_id: string; occurrence_start: string; occurrence_end: string }) => {
    const calendar = calendars.find((item) => item.id === event.calendar_id)
    const start = new Date(event.occurrence_start)
    const end = new Date(event.occurrence_end)
    const canEdit = event.created_by === session?.user.id
      || calendar?.owner_id === session?.user.id
      || members.some((member) => member.calendar_id === event.calendar_id && member.user_id === session?.user.id && member.member_role === 'editor' && member.status === 'accepted')
    return (
      <button type="button" key={event.occurrence_id} disabled={!canEdit} className="calendar-event-card" style={{ borderLeftColor: calendar?.color || '#8b7cf6' }} onClick={() => { if (canEdit) openEditEvent(event) }}>
        <span className="calendar-event-time">{event.is_all_day ? 'All day' : formatDate(start, event.timezone_name, { hour: 'numeric', minute: '2-digit' }) + ' – ' + formatDate(end, event.timezone_name, { hour: 'numeric', minute: '2-digit' })}</span>
        <strong>{event.title}</strong>
        <small>{calendar?.name || 'Calendar'} · {event.category}{event.recurrence_frequency ? ' · Repeats ' + event.recurrence_frequency : ''}</small>
        {!canEdit && <span className="calendar-event-shared">Shared · View only</span>}
      </button>
    )
  }

  if (!session) {
    return <section className="panel-card calendar-signin"><span className="calendar-empty-icon">▦</span><h2>Sign in to use Tikora Calendar</h2><p>Your calendars and events are private to your Tikora account unless you share a calendar.</p></section>
  }

  const visibleInvitations = invitations.map((invite) => ({
    ...invite,
    calendar: calendars.find((calendar) => calendar.id === invite.calendar_id),
  }))

  return (
    <div className="calendar-center page-stack">
      <header className="calendar-heading">
        <div><span className="eyebrow">TIKORA PRODUCTIVITY</span><h1>Calendar</h1><p>Plan personal, work and shared events with time-zone aware dates and reminders.</p></div>
        <div className="calendar-heading-actions">
          <button type="button" className="button button-outline" onClick={() => setCalendarCreateOpen(true)}>＋ New calendar</button>
          <button type="button" className="button button-primary" disabled={!selectedCalendar} onClick={() => openNewEvent()}>＋ Add event</button>
        </div>
      </header>

      {error && <div className="calendar-error" role="alert">{error}</div>}

      {visibleInvitations.length > 0 && <section className="calendar-invitations panel-card">
        <div><span className="eyebrow">SHARED WITH YOU</span><h2>Calendar invitations</h2></div>
        {visibleInvitations.map((invite) => <div className="calendar-invitation-row" key={invite.id}>
          <div><strong>{invite.calendar?.name || 'Shared calendar'}</strong><small>{invite.member_role} access</small></div>
          <button type="button" className="button button-primary" disabled={busy} onClick={() => void respondToInvitation(invite.calendar_id, 'accept')}>Accept</button>
          <button type="button" className="button button-soft" disabled={busy} onClick={() => void respondToInvitation(invite.calendar_id, 'decline')}>Decline</button>
        </div>)}
      </section>}

      {calendars.length === 0 && <section className="panel-card calendar-first-state" role={loading ? 'status' : undefined} aria-live="polite">
        <span className="calendar-empty-icon" aria-hidden="true">▦</span>
        <h2>{loading ? 'Loading your calendars…' : error ? 'Your calendar is ready' : 'Your calendar is ready'}</h2>
        <p>{loading
          ? 'Checking your calendars and scheduled events. Your month view is available below.'
          : error
            ? 'Your calendar view is available below. Refresh to retry loading your saved calendars.'
            : 'Your month view is ready. Create a private calendar to add events, reminders and shared schedules.'}</p>
        {!loading && <div className="calendar-heading-actions">
          <button type="button" className="button button-primary" onClick={() => setCalendarCreateOpen(true)}>＋ Create calendar</button>
          <button type="button" className="button button-outline" onClick={() => void refresh()}>Refresh calendars</button>
        </div>}
      </section>}

      <section className="calendar-toolbar panel-card">
        <div className="calendar-period-controls">
          <button type="button" aria-label="Previous period" onClick={() => movePeriod(-1)}>‹</button>
          <button type="button" onClick={() => setFocusDate(new Date())}>Today</button>
          <button type="button" aria-label="Next period" onClick={() => movePeriod(1)}>›</button>
          <strong>{titleText}</strong>
          <button type="button" onClick={() => void refresh()} disabled={loading} aria-label="Refresh calendar data">↻</button>
        </div>
        <label className="calendar-filter"><span>Calendar</span><select value={selectedCalendarId} disabled={calendars.length === 0} onChange={(event) => setSelectedCalendarId(event.target.value)}><option value="">All calendars</option>{calendars.map((calendar) => <option key={calendar.id} value={calendar.id}>{calendar.name}</option>)}</select></label>
        <div className="calendar-view-switch">{(['month', 'week', 'day', 'agenda'] as CalendarView[]).map((item) => <button type="button" key={item} className={view === item ? 'active' : ''} aria-pressed={view === item} onClick={() => setView(item)}>{item}</button>)}</div>
      </section>

      <section className="calendar-layout">
        <aside className="calendar-side-panel">
          <section className="panel-card calendar-list-panel"><div className="calendar-side-title"><strong>My calendars</strong><button type="button" aria-label="New calendar" onClick={() => setCalendarCreateOpen(true)}>＋</button></div>
            {calendars.length === 0
              ? <p className="calendar-empty-note">No saved calendars yet. Create one to start adding events.</p>
              : calendars.map((calendar) => <button type="button" key={calendar.id} className={selectedCalendarId === calendar.id ? 'calendar-list-item active' : 'calendar-list-item'} onClick={() => setSelectedCalendarId(calendar.id)}>
                  <span style={{ background: calendar.color }} /><span><strong>{calendar.name}</strong><small>{calendar.sharing_mode === 'shared' ? 'Shared calendar' : 'Private calendar'}</small></span>
                </button>)}
          </section>
          {selectedCalendar && <section className="panel-card calendar-settings-panel"><strong>{selectedCalendar.name}</strong><small>{selectedCalendar.timezone_name}</small>
            <button type="button" className="button button-outline" onClick={exportCalendar}>Export .ics</button>
            {selectedCalendar.owner_id === session.user.id && <button type="button" className="button button-soft" onClick={() => { setShareOpen((value) => !value); setError('') }}>Share calendar</button>}
            {selectedCalendarMembers.filter((member) => member.status === 'accepted').length > 0 && <small>{selectedCalendarMembers.filter((member) => member.status === 'accepted').length} accepted member(s)</small>}
          </section>}
        </aside>

        <section className={'calendar-main panel-card view-' + view}>
          <label className="calendar-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search events, locations or notes…" /></label>
          {view === 'month' && <div className="calendar-month-grid">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
            {dateCells.map((date) => {
              const key = dateKeyInZone(date, timeZone)
              const dayEvents = displayedEvents.filter((event) => dateKeyInZone(new Date(event.occurrence_start), timeZone) === key)
              return <div key={key} className={date.getMonth() === focusDate.getMonth() ? 'calendar-day-cell current-month' : 'calendar-day-cell'}>
                <button type="button" className={key === dateKeyInZone(new Date(), timeZone) ? 'calendar-day-number today' : 'calendar-day-number'} onClick={() => { setFocusDate(date); setView('day') }}>{formatDate(date, timeZone, { day: 'numeric' })}</button>
                <div className="calendar-day-events">{dayEvents.slice(0, 3).map(eventCard)}{dayEvents.length > 3 && <button type="button" className="calendar-more-events" onClick={() => { setFocusDate(date); setView('day') }}>+{dayEvents.length - 3} more</button>}</div>
                <button type="button" className="calendar-add-day" aria-label="Add event on this day" disabled={!selectedCalendar} onClick={() => openNewEvent(date)}>＋</button>
              </div>
            })}
          </div>}
          {view !== 'month' && <div className="calendar-agenda-list">
            {dateCells.map((date) => {
              const key = dateKeyInZone(date, timeZone)
              const dayEvents = displayedEvents.filter((event) => dateKeyInZone(new Date(event.occurrence_start), timeZone) === key)
              return <section className="calendar-agenda-day" key={key}>
                <header><strong>{formatDate(date, timeZone, { weekday: 'long', month: 'short', day: 'numeric' })}</strong><button type="button" disabled={!selectedCalendar} onClick={() => openNewEvent(date)}>＋ Add</button></header>
                {dayEvents.length ? dayEvents.map(eventCard) : <p>No events scheduled.</p>}
              </section>
            })}
          </div>}
        </section>
      </section>

      {shareOpen && selectedCalendar && <div className="calendar-modal-backdrop" role="presentation"><section className="calendar-modal panel-card" role="dialog" aria-modal="true" aria-label="Share calendar">
        <header><div><span className="eyebrow">SHARED CALENDAR</span><h2>Invite people</h2><p>Members can see events marked Calendar members. Private events stay private.</p></div><button type="button" aria-label="Close sharing panel" onClick={() => setShareOpen(false)}>×</button></header>
        <form onSubmit={invitePeer} className="calendar-share-form"><label>Person<select value={shareUserId} onChange={(event) => setShareUserId(event.target.value)} required><option value="">Choose a Tikora account</option>{peers.filter((peer) => peer.id !== session.user.id && !selectedCalendarMembers.some((member) => member.user_id === peer.id && ['invited', 'accepted'].includes(member.status))).map((peer) => <option key={peer.id} value={peer.id}>{peer.name}</option>)}</select></label>
          <label>Permission<select value={shareRole} onChange={(event) => setShareRole(event.target.value as 'viewer' | 'editor')}><option value="viewer">Viewer — see shared events</option><option value="editor">Editor — add and edit events</option></select></label>
          <button type="submit" className="button button-primary" disabled={!shareUserId || busy}>Send invitation</button>
        </form>
        <div className="calendar-shared-members">
          <strong>Members and invitations</strong>
          {selectedCalendarMembers.filter((member) => member.user_id !== session.user.id && ['invited', 'accepted'].includes(member.status)).length === 0
            ? <p>No shared members yet.</p>
            : selectedCalendarMembers.filter((member) => member.user_id !== session.user.id && ['invited', 'accepted'].includes(member.status)).map((member) => (
              <div className="calendar-shared-member" key={member.id}>
                <span><strong>{peers.find((peer) => peer.id === member.user_id)?.name ?? 'Tikora user'}</strong><small>{member.member_role} · {member.status}</small></span>
                <button type="button" className="button button-soft" disabled={busy} onClick={() => void removeCalendarMember(member)}>Remove</button>
              </div>
            ))}
        </div>
      </section></div>}

      {calendarCreateOpen && <div className="calendar-modal-backdrop" role="presentation"><section className="calendar-modal panel-card" role="dialog" aria-modal="true" aria-label="Create calendar">
        <header><div><span className="eyebrow">TIKORA CALENDAR</span><h2>New calendar</h2><p>New calendars are private. Sharing is always optional.</p></div><button type="button" aria-label="Close calendar editor" onClick={() => setCalendarCreateOpen(false)}>×</button></header>
        <form onSubmit={saveCalendar} className="calendar-form">
          <label>Calendar name<input required maxLength={100} autoFocus value={calendarName} onChange={(event) => setCalendarName(event.target.value)} placeholder="Personal, Work, Family…" /></label>
          <label>Description<input value={calendarDescription} onChange={(event) => setCalendarDescription(event.target.value)} maxLength={240} placeholder="What is this calendar for?" /></label>
          <label>Time zone<input value={calendarTimezone} onChange={(event) => setCalendarTimezone(event.target.value)} placeholder="America/Jamaica" /></label>
          <label>Calendar color<input type="color" value={calendarColor} onChange={(event) => setCalendarColor(event.target.value)} /></label>
          <footer><button type="button" className="button button-soft" onClick={() => setCalendarCreateOpen(false)}>Cancel</button><button type="submit" className="button button-primary" disabled={!calendarName.trim() || busy}>{busy ? 'Saving…' : 'Create calendar'}</button></footer>
        </form>
      </section></div>}

      {eventEditorOpen && selectedCalendar && <div className="calendar-modal-backdrop" role="presentation"><section className="calendar-modal calendar-event-modal panel-card" role="dialog" aria-modal="true" aria-label={editingEvent ? 'Edit event' : 'Create event'}>
        <header><div><span className="eyebrow">{selectedCalendar.name}</span><h2>{editingEvent ? 'Edit event' : 'New event'}</h2><p>Dates are stored with time-zone information. Reminders are saved with the event.</p></div><button type="button" aria-label="Close event editor" onClick={() => setEventEditorOpen(false)}>×</button></header>
        <form onSubmit={saveEvent} className="calendar-form">
          <label>Title<input required maxLength={180} autoFocus value={eventDraft.title} onChange={(event) => setEventDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Event title" /></label>
          <div className="calendar-form-two"><label>Starts<input type="datetime-local" required value={eventDraft.starts_at} onChange={(event) => setEventDraft((current) => ({ ...current, starts_at: event.target.value }))} /></label><label>Ends<input type="datetime-local" required value={eventDraft.ends_at} onChange={(event) => setEventDraft((current) => ({ ...current, ends_at: event.target.value }))} /></label></div>
          <label className="calendar-checkbox"><input type="checkbox" checked={eventDraft.is_all_day} onChange={(event) => setEventDraft((current) => ({ ...current, is_all_day: event.target.checked }))} /> All-day event</label>
          <div className="calendar-form-two"><label>Location<input value={eventDraft.location} onChange={(event) => setEventDraft((current) => ({ ...current, location: event.target.value }))} /></label><label>Category<select value={eventDraft.category} onChange={(event) => setEventDraft((current) => ({ ...current, category: event.target.value as EventDraft['category'] }))}>{categories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}</select></label></div>
          <label>Description<textarea rows={3} value={eventDraft.description} onChange={(event) => setEventDraft((current) => ({ ...current, description: event.target.value }))} /></label>
          {selectedCalendar.sharing_mode === 'shared' && <label>Event visibility<select value={eventDraft.visibility} onChange={(event) => setEventDraft((current) => ({ ...current, visibility: event.target.value as EventDraft['visibility'] }))}><option value="private">Private — only you and calendar owner</option><option value="calendar_members">Calendar members</option></select></label>}
          <div className="calendar-form-two"><label>Repeat<select value={eventDraft.recurrence_frequency} onChange={(event) => setEventDraft((current) => ({ ...current, recurrence_frequency: event.target.value as EventDraft['recurrence_frequency'] }))}><option value="">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label><label>Every<input type="number" min={1} max={12} value={eventDraft.recurrence_interval} onChange={(event) => setEventDraft((current) => ({ ...current, recurrence_interval: Number(event.target.value) || 1 }))} /></label></div>
          {eventDraft.recurrence_frequency && <label>Repeat until<input type="date" value={eventDraft.recurrence_until} onChange={(event) => setEventDraft((current) => ({ ...current, recurrence_until: event.target.value }))} /></label>}
          <div className="calendar-form-two"><label>Reminder<select value={eventDraft.reminder_minutes} onChange={(event) => setEventDraft((current) => ({ ...current, reminder_minutes: Number(event.target.value) }))}><option value={0}>At event time</option><option value={5}>5 minutes before</option><option value={10}>10 minutes before</option><option value={15}>15 minutes before</option><option value={30}>30 minutes before</option><option value={60}>1 hour before</option><option value={1440}>1 day before</option></select></label><label>Time zone<input value={selectedCalendar.timezone_name} readOnly /></label></div>
          <p className="calendar-reminder-note">Reminder timing is saved with this event. Background push delivery and system-calendar sync are separate integrations.</p>
          {error && <div className="calendar-error" role="alert">{error}</div>}
          <footer><button type="button" className="button button-soft" onClick={() => setEventEditorOpen(false)}>Cancel</button>{editingEvent && <button type="button" className="button button-soft danger" onClick={() => void deleteEvent(editingEvent)}>Delete</button>}<button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Saving…' : editingEvent ? 'Save changes' : 'Create event'}</button></footer>
        </form>
      </section></div>}
    </div>
  )
}
