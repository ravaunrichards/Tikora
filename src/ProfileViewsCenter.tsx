import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './profile-views.css'

type ViewSettings = {
  enabled: boolean
  appear_in_viewer_lists: boolean
  notifications_enabled: boolean
  show_repeat_visits: boolean
  show_visit_time: boolean
  history_enabled: boolean
  retention_days: number
}
type Viewer = {
  event_id: string
  visitor_id: string
  username: string | null
  display_name: string | null
  avatar_url: string | null
  viewed_at: string
  expires_at: string
  repeat_visits: number
  notification_id: string | null
  notification_read_at: string | null
}
type AnalyticsDay = { view_date: string; views: number; unique_visitors: number; returning_visitors: number }
type ViewSummary = { total_views: number; unique_visitors: number; returning_visitors: number; unread_notifications: number }
type AdminConfig = {
  enabled: boolean
  premium_enabled: boolean
  free_retention_days: number
  premium_retention_days: number
  active_events: number
  expiring_events: number
}
const defaults: ViewSettings = {
  enabled: true, appear_in_viewer_lists: true, notifications_enabled: true,
  show_repeat_visits: true, show_visit_time: true, history_enabled: true, retention_days: 7,
}

export function ProfileViewTracker({ viewerId, profileId }: { viewerId?: string | null; profileId?: string | null }) {
  useEffect(() => {
    if (!supabase || !viewerId || !profileId || viewerId === profileId || !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(profileId)) return
    let active = true
    const client = supabase as any
    const eventKey = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16) })
    void client.rpc('record_tikora_profile_view', { p_profile_id: profileId, p_event_key: eventKey })
      .then(({ error }: { error: { message: string } | null }) => {
        if (active && error) console.warn('Profile view could not be recorded:', error.message)
      })
    return () => { active = false }
  }, [viewerId, profileId])
  return null
}

export default function ProfileViewsCenter({ session, mode = 'user', onNotify }: {
  session: Session | null
  mode?: 'user' | 'admin'
  onNotify?: (message: string) => void
}) {
  const [settings, setSettings] = useState<ViewSettings>(defaults)
  const [viewers, setViewers] = useState<Viewer[]>([])
  const [analyticsRows, setAnalyticsRows] = useState<AnalyticsDay[]>([])
  const [summary, setSummary] = useState<ViewSummary | null>(null)
  const [access, setAccess] = useState<{ system_enabled: boolean; premium_enabled: boolean; is_premium: boolean; free_retention_days: number; premium_retention_days: number } | null>(null)
  const [adminConfig, setAdminConfig] = useState<AdminConfig | null>(null)
  const [tab, setTab] = useState<'all' | 'recent' | 'returning' | 'analytics' | 'settings'>('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const db = supabase as any

  const load = useCallback(async () => {
    if (!db || !session) { setLoading(false); return }
    setLoading(true); setError('')
    try {
      if (mode === 'admin') {
        const { data, error: resultError } = await db.rpc('admin_get_tikora_profile_view_config')
        if (resultError) throw resultError
        const row = Array.isArray(data) ? data[0] : data
        if (row) setAdminConfig(row as AdminConfig)
      } else {
        const [accessResult, settingsResult, viewersResult, summaryResult] = await Promise.all([
          db.rpc('get_tikora_profile_view_access'),
          db.from('profile_view_settings').select('*').eq('user_id', session.user.id).maybeSingle(),
          db.rpc('get_tikora_profile_viewers'),
          db.rpc('get_tikora_profile_view_summary'),
        ])
        if (accessResult.error) throw accessResult.error
        if (settingsResult.error) throw settingsResult.error
        if (viewersResult.error) throw viewersResult.error
        if (summaryResult.error) throw summaryResult.error
        const accessRow = Array.isArray(accessResult.data) ? accessResult.data[0] : accessResult.data
        setAccess(accessRow ?? null)
        setSettings({ ...defaults, ...(settingsResult.data ?? {}) })
        setViewers((viewersResult.data ?? []) as Viewer[])
        setSummary((Array.isArray(summaryResult.data) ? summaryResult.data[0] : summaryResult.data) ?? null)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Profile Views could not be loaded.')
    } finally { setLoading(false) }
  }, [session?.user.id, mode])

  useEffect(() => {
    setViewers([])
    setSummary(null)
    setAnalyticsRows([])
    setAccess(null)
    setTab('all')
  }, [session?.user.id])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (mode !== 'user' || !session || !db) return
    const channel = db.channel('profile-views-' + session.user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'profile_view_events', filter: 'profile_id=eq.' + session.user.id }, () => { void load() })
      .subscribe()
    return () => { void db.removeChannel(channel) }
  }, [session?.user.id, mode, load])

  const visibleViewers = useMemo(() => {
    if (tab === 'recent') return viewers.slice(0, 20)
    if (tab === 'returning') return viewers.filter((item) => Number(item.repeat_visits) > 1)
    return viewers
  }, [viewers, tab])
  const uniqueVisitors = Number(summary?.unique_visitors ?? new Set(viewers.map((item) => item.visitor_id)).size)
  const returningVisitors = Number(summary?.returning_visitors ?? new Set(viewers.filter((item) => Number(item.repeat_visits) > 1).map((item) => item.visitor_id)).size)
  const unreadNotifications = Number(summary?.unread_notifications ?? viewers.filter((item) => item.notification_id && !item.notification_read_at).length)
  const weeklyViews = useMemo(() => analyticsRows.slice(-7).reduce((sum, item) => sum + Number(item.views), 0), [analyticsRows])
  const monthlyViews = useMemo(() => analyticsRows.reduce((sum, item) => sum + Number(item.views), 0), [analyticsRows])
  const peakDailyViews = useMemo(() => Math.max(0, ...analyticsRows.map(item => Number(item.views))), [analyticsRows])

  useEffect(() => {
    if (mode !== 'user' || tab !== 'analytics' || !access?.is_premium || !session || !db) return
    let active = true
    void db.rpc('get_tikora_profile_view_analytics').then(({ data, error: resultError }: { data: AnalyticsDay[] | null; error: { message: string } | null }) => {
      if (!active) return
      if (resultError) setError(resultError.message)
      else setAnalyticsRows(data ?? [])
    })
    return () => { active = false }
  }, [mode, tab, access?.is_premium, session?.user.id])

  async function saveSettings(next: ViewSettings) {
    if (!db || !session) return
    setSaving(true); setError(''); setNotice('')
    try {
      const { error: resultError } = await db.rpc('save_tikora_profile_view_settings', {
        p_enabled: next.enabled,
        p_appear_in_viewer_lists: next.appear_in_viewer_lists,
        p_notifications_enabled: next.notifications_enabled,
        p_show_repeat_visits: next.show_repeat_visits,
        p_show_visit_time: next.show_visit_time,
        p_history_enabled: next.history_enabled,
        p_retention_days: Number(next.retention_days),
      })
      if (resultError) throw resultError
      setSettings(next)
      setNotice('Your Profile Views preferences are saved and synchronized.')
      onNotify?.('Profile Views settings saved.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your Profile Views settings could not be saved.')
    } finally { setSaving(false) }
  }

  async function markNotificationsRead() {
    if (!db || !session || !unreadNotifications) return
    const { error: resultError } = await db.from('profile_view_notifications').update({ read_at: new Date().toISOString() }).eq('user_id', session.user.id).is('read_at', null)
    if (resultError) { setError(resultError.message); return }
    await load()
  }

  async function saveAdminConfig(next: AdminConfig) {
    if (!db || !session) return
    setSaving(true); setError(''); setNotice('')
    try {
      const { error: resultError } = await db.rpc('admin_update_tikora_profile_view_config', {
        p_enabled: next.enabled, p_premium_enabled: next.premium_enabled,
        p_free_retention_days: Number(next.free_retention_days),
        p_premium_retention_days: Number(next.premium_retention_days),
      })
      if (resultError) throw resultError
      setAdminConfig(next)
      setNotice('Profile Views platform configuration saved.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Administrator settings could not be saved.')
    } finally { setSaving(false) }
  }

  function toggle(key: keyof ViewSettings) {
    void saveSettings({ ...settings, [key]: !settings[key] })
  }

  if (!session) return <section className="panel-card pv-panel"><h2>Profile Views</h2><p>Sign in to manage profile visitors and privacy settings.</p></section>

  if (mode === 'admin') return <section className="admin-content pv-admin">
    <div className="admin-section-title"><div><h2>Profile Views Management</h2><p>Independent controls for profile-visit tracking, privacy retention and Premium availability.</p></div><button className="admin-row-action" disabled={loading || saving} onClick={() => void load()}>Refresh</button></div>
    {loading ? <p className="admin-loading">Loading Profile Views configuration…</p> : adminConfig ? <>
      <div className="admin-stat-grid">
        <article className="admin-stat"><span>Unexpired profile-view events</span><strong>{Number(adminConfig.active_events).toLocaleString()}</strong><small>Profile visits only</small></article>
        <article className="admin-stat"><span>Expired events awaiting cleanup</span><strong>{Number(adminConfig.expiring_events).toLocaleString()}</strong><small>Scheduled retention cleanup</small></article>
      </div>
      <div className="pv-settings-grid">
        <label className="pv-toggle"><span><strong>Enable Profile Views</strong><small>Master platform switch for profile visit recording and viewer history.</small></span><input type="checkbox" checked={adminConfig.enabled} disabled={saving} onChange={e => setAdminConfig({ ...adminConfig, enabled: e.target.checked })} /></label>
        <label className="pv-toggle"><span><strong>Enable Premium Profile Views</strong><small>Allow trusted Premium entitlements to unlock extended history and analytics.</small></span><input type="checkbox" checked={adminConfig.premium_enabled} disabled={saving} onChange={e => setAdminConfig({ ...adminConfig, premium_enabled: e.target.checked })} /></label>
        <label className="pv-field">Free retention maximum<select value={adminConfig.free_retention_days} disabled={saving} onChange={e => setAdminConfig({ ...adminConfig, free_retention_days: Number(e.target.value) })}><option value={1}>24 hours</option><option value={7}>7 days</option></select></label>
        <label className="pv-field">Premium retention maximum<select value={adminConfig.premium_retention_days} disabled={saving} onChange={e => setAdminConfig({ ...adminConfig, premium_retention_days: Number(e.target.value) })}>{[30,60,90,180,365].map(n => <option value={n} key={n}>{n} days</option>)}</select></label>
      </div>
      <button className="button button-primary" disabled={saving} onClick={() => void saveAdminConfig(adminConfig)}>{saving ? 'Saving…' : 'Save Profile Views controls'}</button>
      <p className="pv-note">Administrators can manage feature availability and retention limits. This console does not expose private visitor identities or individual browsing histories.</p>
    </> : <p className="admin-empty">No configuration is available.</p>}
    {error && <p className="pv-error" role="alert">{error}</p>}{notice && <p className="pv-notice" role="status">{notice}</p>}
  </section>

  return <section className="panel-card pv-panel">
    <div className="pv-heading"><div><span className="eyebrow">YOUR PROFILE ACTIVITY</span><h2>Profile Views</h2><p>See people who visited your profile. This feature tracks profile visits only.</p></div><div className="pv-heading-actions"><span className="pv-live"><i /> Real-time · {unreadNotifications} new</span>{unreadNotifications > 0 && <button type="button" className="pv-mark-read" onClick={() => void markNotificationsRead()}>Mark alerts read</button>}</div></div>
    {!access?.system_enabled && <div className="pv-note">Profile Views is temporarily disabled by TIKORA.</div>}
    <div className="pv-stats">
      <article><span>Total visits</span><strong>{Number(summary?.total_views ?? viewers.length).toLocaleString()}</strong></article>
      <article><span>Unique visitors</span><strong>{uniqueVisitors.toLocaleString()}</strong></article>
      <article><span>Returning visitors</span><strong>{returningVisitors.toLocaleString()}</strong></article>
    </div>
    <nav className="pv-tabs" aria-label="Profile Views sections">
      {(['all','recent','returning','analytics','settings'] as const).map(item => <button key={item} type="button" className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{({all:'All views',recent:'Recent',returning:'Returning',analytics:'Insights',settings:'Settings'} as const)[item]}</button>)}
    </nav>
    {loading ? <div className="pv-empty">Loading your profile visitors…</div> : tab === 'settings' ? <div className="pv-settings-grid">
      <label className="pv-toggle"><span><strong>Enable Profile Views</strong><small>Allow TIKORA to record eligible visits to your profile.</small></span><input type="checkbox" checked={settings.enabled} disabled={saving || !access?.system_enabled} onChange={() => toggle('enabled')} /></label>
      <label className="pv-toggle"><span><strong>Appear in other users’ viewer lists</strong><small>When off, your future profile visits are not attributed to your account.</small></span><input type="checkbox" checked={settings.appear_in_viewer_lists} disabled={saving || !access?.system_enabled} onChange={() => toggle('appear_in_viewer_lists')} /></label>
      <label className="pv-toggle"><span><strong>Profile-view notifications</strong><small>Receive an in-app notification when someone visits your profile.</small></span><input type="checkbox" checked={settings.notifications_enabled} disabled={saving} onChange={() => toggle('notifications_enabled')} /></label>
      <label className="pv-toggle"><span><strong>Show repeat visits</strong><small>Display repeat-visit counts in your viewer history.</small></span><input type="checkbox" checked={settings.show_repeat_visits} disabled={saving} onChange={() => toggle('show_repeat_visits')} /></label>
      <label className="pv-toggle"><span><strong>Show visit time</strong><small>Display the date and time of eligible visits.</small></span><input type="checkbox" checked={settings.show_visit_time} disabled={saving} onChange={() => toggle('show_visit_time')} /></label>
      <label className="pv-toggle"><span><strong>Profile-view history</strong><small>Pause and resume your stored profile-view history.</small></span><input type="checkbox" checked={settings.history_enabled} disabled={saving} onChange={() => toggle('history_enabled')} /></label>
      <label className="pv-field">Keep my viewer history<select value={settings.retention_days} disabled={saving} onChange={e => void saveSettings({ ...settings, retention_days: Number(e.target.value) })}><option value={1}>24 hours</option><option value={7}>7 days</option><option value={30} disabled={!access?.is_premium}>30 days · Premium</option><option value={90} disabled={!access?.is_premium}>90 days · Premium</option></select><small>{access?.is_premium ? 'Premium retention options are available.' : 'Free history is limited to 7 days. Premium retention requires an active entitlement.'}</small></label>
    </div> : tab === 'analytics' ? (access?.is_premium ? <><div className="pv-insights"><article><strong>{weeklyViews.toLocaleString()}</strong><span>Visits in the last 7 days</span></article><article><strong>{monthlyViews.toLocaleString()}</strong><span>Visits in the last 30 days</span></article><article><strong>{peakDailyViews.toLocaleString()}</strong><span>Highest daily visit count</span></article></div><div className="pv-chart" role="img" aria-label="Daily profile visits over the last 30 days">{analyticsRows.map(day => <div className="pv-chart-day" key={day.view_date} title={new Date(day.view_date + 'T00:00:00').toLocaleDateString() + ': ' + day.views + ' profile visits'}><span className="pv-chart-bar" style={{ height: Math.max(3, Number(day.views) / Math.max(peakDailyViews, 1) * 100) + '%' }} /><small>{new Date(day.view_date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small></div>)}</div><p className="pv-note">Premium insights use unexpired, mutually visible profile visits only. No post, story, video or LIVE view data is included.</p></> : <div className="pv-empty">Premium Profile Insights requires an active TIKORA Premium entitlement. Basic visitor history remains available here.</div>) : <div className="pv-viewer-list">
      {visibleViewers.map(item => <article className="pv-viewer" key={item.event_id}>
        <div className="pv-avatar">{item.avatar_url ? <img src={item.avatar_url} alt="" /> : (item.display_name || item.username || 'T').slice(0,1).toUpperCase()}</div>
        <div className="pv-person"><strong>{item.display_name || item.username || 'TIKORA member'}</strong><small>@{item.username || 'member'}{settings.show_repeat_visits && Number(item.repeat_visits) > 1 ? ' · ' + item.repeat_visits + ' visits' : ''}</small></div>
        <div className="pv-visit-time">{settings.show_visit_time ? new Date(item.viewed_at).toLocaleString() : 'Recent visit'}<small>Expires {new Date(item.expires_at).toLocaleDateString()}</small></div>
      </article>)}
      {!visibleViewers.length && <div className="pv-empty">No profile visitors to show yet. Eligible profile visits will appear here.</div>}
    </div>}
    {error && <p className="pv-error" role="alert">{error}</p>}{notice && <p className="pv-notice" role="status">{notice}</p>}
    <p className="pv-note">Privacy is mutual: a visit is shown only when both accounts allow viewer-list visibility. Turning visibility off prevents attribution on future visits. Expired records are excluded and automatically cleaned up.</p>
  </section>
}
