export type ScreenTimeSettings = {
  dailyLimitMinutes: number | null
  remindersEnabled: boolean
  breakReminderMinutes: number | null
  sleepReminderEnabled: boolean
  sleepReminderTime: string
}
export type ScreenTimeUsage = Record<string, number>
export const DEFAULT_SCREEN_TIME_SETTINGS: ScreenTimeSettings = {
  dailyLimitMinutes: 120,
  remindersEnabled: true,
  breakReminderMinutes: 60,
  sleepReminderEnabled: false,
  sleepReminderTime: '22:00',
}
export function localScreenTimeDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
/** Split active time by local calendar day, respecting DST boundaries. */
export function splitElapsedAcrossLocalDays(startAt: number, endAt: number): ScreenTimeUsage {
  const result: ScreenTimeUsage = {}
  if (!Number.isFinite(startAt) || !Number.isFinite(endAt) || endAt <= startAt) return result
  let cursor = startAt
  while (cursor < endAt) {
    const date = new Date(cursor)
    const nextMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0).getTime()
    const segmentEnd = Math.min(endAt, nextMidnight)
    const key = localScreenTimeDateKey(date)
    result[key] = (result[key] ?? 0) + (segmentEnd - cursor) / 1000
    cursor = segmentEnd
  }
  return result
}
export function formatScreenDuration(seconds: number): string {
  const totalMinutes = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds / 60 : 0))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours && minutes) return `${hours}h ${minutes}m`
  if (hours) return `${hours}h`
  return `${minutes}m`
}
export function getScreenTimeWeek(usage: ScreenTimeUsage, now: Date = new Date()) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index, 12)
    const dateKey = localScreenTimeDateKey(date)
    return {
      dateKey,
      label: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date),
      seconds: Math.max(0, Number(usage[dateKey]) || 0),
      isToday: index === 6,
    }
  })
}
