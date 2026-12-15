import { useEffect, useMemo, useRef } from 'react'
import { useSavedState } from './lib/storage'
import {
  DEFAULT_SCREEN_TIME_SETTINGS,
  formatScreenDuration,
  getScreenTimeWeek,
  localScreenTimeDateKey,
  splitElapsedAcrossLocalDays,
  type ScreenTimeSettings,
  type ScreenTimeUsage,
} from './lib/screen-time'

type ScreenTimeProps = {
  open: boolean
  onBack: () => void
  onNotify: (message: string) => void
}

export default function ScreenTime({ open, onBack, onNotify }: ScreenTimeProps) {
  const [settings, setSettings] = useSavedState<ScreenTimeSettings>(
    'tikora.screenTime.settings',
    DEFAULT_SCREEN_TIME_SETTINGS,
  )
  const [usage, setUsage] = useSavedState<ScreenTimeUsage>('tikora.screenTime.usage', {})
  const usageRef = useRef(usage)
  const settingsRef = useRef(settings)
  const notifyRef = useRef(onNotify)

  usageRef.current = usage
  settingsRef.current = settings
  notifyRef.current = onNotify

  // This component stays mounted across navigation so every foreground Tikora
  // screen contributes to the same daily usage total.
  useEffect(() => {
    let active = document.visibilityState === 'visible'
    let lastTick = Date.now()
    const deliveredReminders = new Set<string>()

    const tick = () => {
      const now = Date.now()
      if (active && now > lastTick) {
        const increments = splitElapsedAcrossLocalDays(lastTick, now)
        if (Object.keys(increments).length > 0) {
          const previous = usageRef.current
          const next: ScreenTimeUsage = { ...previous }
          Object.entries(increments).forEach(([day, seconds]) => {
            next[day] = Math.max(0, Number(next[day]) || 0) + seconds
          })

          // Keep a rolling 30-day history instead of growing local storage forever.
          const retentionStart = new Date(now)
          retentionStart.setDate(retentionStart.getDate() - 29)
          const retentionKey = localScreenTimeDateKey(retentionStart)
          Object.keys(next).forEach((day) => {
            if (day < retentionKey) delete next[day]
          })

          usageRef.current = next
          setUsage(next)

          const today = localScreenTimeDateKey(new Date(now))
          const beforeToday = Math.max(0, Number(previous[today]) || 0)
          const afterToday = Math.max(0, Number(next[today]) || 0)
          const preferences = settingsRef.current

          if (preferences.remindersEnabled) {
            const dailyLimit = preferences.dailyLimitMinutes
            if (
              dailyLimit !== null
              && dailyLimit > 0
              && beforeToday < dailyLimit * 60
              && afterToday >= dailyLimit * 60
              && !deliveredReminders.has(`limit:${today}`)
            ) {
              deliveredReminders.add(`limit:${today}`)
              notifyRef.current(`You have reached your ${dailyLimit}-minute Tikora daily screen time limit. Take a break whenever you are ready.`)
            }

            const breakMinutes = preferences.breakReminderMinutes
            if (breakMinutes !== null && breakMinutes > 0) {
              const intervalSeconds = breakMinutes * 60
              const oldStep = Math.floor(beforeToday / intervalSeconds)
              const newStep = Math.floor(afterToday / intervalSeconds)
              const reminderKey = `break:${today}:${newStep}`
              if (newStep > oldStep && !deliveredReminders.has(reminderKey)) {
                deliveredReminders.add(reminderKey)
                notifyRef.current(`You have been on Tikora for a while. Consider taking a ${breakMinutes}-minute break.`)
              }
            }
          }

          const sleepTime = preferences.sleepReminderTime.split(':').map(Number)
          if (preferences.sleepReminderEnabled && sleepTime.length === 2) {
            const localNow = new Date(now)
            const currentMinutes = localNow.getHours() * 60 + localNow.getMinutes()
            const targetMinutes = sleepTime[0] * 60 + sleepTime[1]
            if (
              Number.isFinite(targetMinutes)
              && targetMinutes >= 0
              && currentMinutes >= targetMinutes
              && afterToday > 0
              && !deliveredReminders.has(`sleep:${today}`)
            ) {
              deliveredReminders.add(`sleep:${today}`)
              notifyRef.current('Your Tikora wind-down time has arrived. Consider putting the app away for the night.')
            }
          }
        }
      }
      lastTick = now
    }

    const onVisibilityChange = () => {
      tick()
      active = document.visibilityState === 'visible'
      lastTick = Date.now()
    }
    const onFocus = () => {
      tick()
      active = true
      lastTick = Date.now()
    }
    const onBlur = () => {
      tick()
      active = false
      lastTick = Date.now()
    }

    const interval = window.setInterval(tick, 10_000)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)
    window.addEventListener('pagehide', onBlur)
    window.addEventListener('pageshow', onFocus)

    return () => {
      tick()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('pagehide', onBlur)
      window.removeEventListener('pageshow', onFocus)
    }
  }, [])

  const todayKey = localScreenTimeDateKey(new Date())
  const todaySeconds = Math.max(0, Number(usage[todayKey]) || 0)
  const week = useMemo(() => getScreenTimeWeek(usage), [usage])
  const weeklySeconds = week.reduce((total, day) => total + day.seconds, 0)
  const averageSeconds = weeklySeconds / 7
  const limitMinutes = settings.dailyLimitMinutes
  const limitSeconds = limitMinutes === null ? null : limitMinutes * 60
  const limitProgress = limitSeconds && limitSeconds > 0
    ? Math.min(100, Math.round(todaySeconds / limitSeconds * 100))
    : 0
  const chartMax = Math.max(60, ...week.map((day) => day.seconds), limitSeconds ?? 0)

  function updateSetting<K extends keyof ScreenTimeSettings>(key: K, value: ScreenTimeSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }))
  }

  function clearHistory() {
    if (!window.confirm('Clear all locally stored Tikora screen time history on this device?')) return
    const empty: ScreenTimeUsage = {}
    usageRef.current = empty
    setUsage(empty)
    onNotify('Your local Tikora screen time history has been cleared.')
  }

  if (!open) return null

  return (
    <div className="page-stack screen-time-page">
      <div className="screen-time-heading">
        <div>
          <div className="eyebrow">MORE · WELLBEING</div>
          <h1>Screen Time</h1>
          <p>Build healthier habits and stay in control of your time on Tikora.</p>
        </div>
        <button type="button" className="button button-soft" onClick={onBack}>← Settings</button>
      </div>

      <section className="panel-card screen-time-overview">
        <div>
          <div className="eyebrow">TODAY ON TIKORA</div>
          <div className="screen-time-total">{formatScreenDuration(todaySeconds)}</div>
          <p className="studio-muted">Active foreground time on this device</p>
          <div className="screen-time-progress-copy">
            {limitMinutes === null
              ? 'No daily limit set'
              : `${formatScreenDuration(Math.max(0, (limitSeconds ?? 0) - todaySeconds))} remaining of your ${formatScreenDuration(limitSeconds ?? 0)} limit`}
          </div>
        </div>
        <div
          className="screen-time-progress-ring"
          style={{ background: `conic-gradient(var(--accent, #a78bfa) ${limitProgress}%, rgba(255,255,255,.09) 0)` }}
          role="img"
          aria-label={limitMinutes === null ? 'No daily screen time limit' : `${limitProgress}% of daily screen time limit used`}
        >
          <div><strong>{limitMinutes === null ? '—' : `${limitProgress}%`}</strong><span>of limit</span></div>
        </div>
      </section>

      <section className="panel-card screen-time-week-card">
        <div className="section-heading-row compact">
          <div><div className="eyebrow">YOUR ACTIVITY</div><h2>Last 7 days</h2></div>
          <span className="period-chip">{formatScreenDuration(weeklySeconds)} total</span>
        </div>
        <div className="screen-time-week-stats">
          <div><strong>{formatScreenDuration(averageSeconds)}</strong><span>Daily average</span></div>
          <div><strong>{formatScreenDuration(todaySeconds)}</strong><span>Today</span></div>
        </div>
        <div className="screen-time-chart" role="list" aria-label="Tikora screen time during the last seven days">
          {week.map((day) => {
            const height = day.seconds > 0 ? Math.max(5, Math.round(day.seconds / chartMax * 100)) : 3
            return (
              <div
                className={day.isToday ? 'screen-time-chart-day today' : 'screen-time-chart-day'}
                key={day.dateKey}
                role="listitem"
                aria-label={`${day.label}: ${formatScreenDuration(day.seconds)}`}
              >
                <strong>{formatScreenDuration(day.seconds)}</strong>
                <div className="screen-time-chart-track"><span style={{ height: `${height}%` }} /></div>
                <small>{day.label.slice(0, 3)}</small>
              </div>
            )
          })}
        </div>
        <p className="screen-time-footnote">Only time while Tikora is open and in the foreground is counted. Usage stays on this device.</p>
      </section>

      <section className="panel-card screen-time-controls">
        <div className="section-heading-row compact">
          <div><div className="eyebrow">SET HEALTHY BOUNDARIES</div><h2>Time management</h2></div>
        </div>
        <label className="screen-time-setting-row" htmlFor="screen-time-limit">
          <span><strong>Daily screen time limit</strong><small>Get a reminder when you reach your chosen daily limit.</small></span>
          <select
            id="screen-time-limit"
            className="screen-time-select"
            value={settings.dailyLimitMinutes ?? 'off'}
            onChange={(event) => updateSetting('dailyLimitMinutes', event.currentTarget.value === 'off' ? null : Number(event.currentTarget.value))}
          >
            <option value="off">Off</option>
            <option value="30">30 minutes</option>
            <option value="60">1 hour</option>
            <option value="90">1 hour 30 minutes</option>
            <option value="120">2 hours</option>
            <option value="180">3 hours</option>
            <option value="240">4 hours</option>
            <option value="360">6 hours</option>
            <option value="480">8 hours</option>
          </select>
        </label>
        <label className="screen-time-setting-row" htmlFor="screen-time-break">
          <span><strong>Break reminders</strong><small>Remind you to pause after accumulated Tikora use.</small></span>
          <select
            id="screen-time-break"
            className="screen-time-select"
            value={settings.breakReminderMinutes ?? 'off'}
            onChange={(event) => updateSetting('breakReminderMinutes', event.currentTarget.value === 'off' ? null : Number(event.currentTarget.value))}
          >
            <option value="off">Off</option>
            <option value="30">Every 30 minutes</option>
            <option value="45">Every 45 minutes</option>
            <option value="60">Every hour</option>
            <option value="90">Every 90 minutes</option>
          </select>
        </label>
        <label className="screen-time-setting-row" htmlFor="screen-time-reminders">
          <span><strong>Usage reminders</strong><small>Show daily-limit and break reminders inside Tikora.</small></span>
          <input id="screen-time-reminders" className="screen-time-checkbox" type="checkbox" checked={settings.remindersEnabled} onChange={(event) => updateSetting('remindersEnabled', event.currentTarget.checked)} />
        </label>
        <label className="screen-time-setting-row" htmlFor="screen-time-sleep">
          <span><strong>Sleep reminder</strong><small>Choose a time to wind down and close Tikora.</small></span>
          <input id="screen-time-sleep" className="screen-time-checkbox" type="checkbox" checked={settings.sleepReminderEnabled} onChange={(event) => updateSetting('sleepReminderEnabled', event.currentTarget.checked)} />
        </label>
        <label className="screen-time-setting-row screen-time-setting-time" htmlFor="screen-time-sleep-time">
          <span><strong>Wind-down time</strong><small>Uses your device's local time.</small></span>
          <input id="screen-time-sleep-time" className="screen-time-time-input" type="time" value={settings.sleepReminderTime} disabled={!settings.sleepReminderEnabled} onChange={(event) => updateSetting('sleepReminderTime', event.currentTarget.value)} />
        </label>
        <div className="screen-time-controls-footer">
          <span>Reminders appear while Tikora is open. They do not block access to the app.</span>
          <button type="button" className="button button-soft" onClick={clearHistory}>Clear history</button>
        </div>
      </section>

      <section className="screen-time-privacy-note">
        <strong>Your time, your data.</strong>
        <p>Screen Time records Tikora's active foreground usage only. It does not inspect other apps, websites or device activity, and your history and preferences are stored locally on this device.</p>
      </section>
    </div>
  )
}
