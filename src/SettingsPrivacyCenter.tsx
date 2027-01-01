import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Json } from './types/database.types'
import { supabase } from './lib/supabase'
import './settings-privacy-center.css'

type PreferenceValue = boolean | string | string[]
type Control =
  | { kind: 'toggle'; key: string; label: string; description: string; dependsOn?: string }
  | { kind: 'select'; key: string; label: string; description: string; options: Array<{ value: string; label: string }> }

type Group = { title: string; description?: string; controls: Control[] }
type Category = { id: string; title: string; description: string; groups: Group[] }

const defaultPreferences: Record<string, PreferenceValue> = {
  postReuseEnabled: true, postDownloadsEnabled: true, likedVideosVisible: true, viewerHistoryVisible: true,
  mentionsEnabled: true, audienceControlsEnabled: true, postAudience: 'public', commentPermission: 'everyone',
  restrictedMode: false, personalizedPostSuggestions: true, postsFromFollowedAccounts: true,
  postsFromPeopleYouMayKnow: true, repostSuggestions: true, postsYouMayLike: true,
  inAppNotifications: true, interactionNotifications: true, notifyLikes: true, notifySaves: true,
  notifyComments: true, notifyNewFollowers: true, notifyReposts: true, notifyInteractedPosts: true,
  notifyStreaks: true, notifyMentions: true, notificationSchedule: 'always', quietStart: '22:00', quietEnd: '07:00',
  directMessageNotifications: true, messagePreviews: true, messageRequests: true,
  voiceCallPolicy: 'followers', videoCallPolicy: 'followers', alertTone: 'default',
  bulletinNotifications: true, bulletinNewPosts: true, bulletinInvitations: true,
  bulletinInteractions: true, bulletinNewMembers: true,
  liveEventNotifications: true, liveNotifications: true, creatorRankingNotifications: true,
  promoteOrderUpdates: true, adsManagerUpdates: true, weeklyScreenTimeUpdates: true,
  peopleYouMayKnowUpdates: true, customizedUpdates: true, emailNotifications: false,
  smsNotifications: false, notificationsFromTikoraAccounts: true,
  familyPairingUpdates: true, breakReminders: true,
  autoplay: true, dataSaver: false, reducedMotion: false, displayTheme: 'system',
  fontScale: 'normal', highContrast: false, largeTouchTargets: false,
  contactDiscovery: true, locationBasedSuggestions: false, personalizedAds: true,
  filterKeywords: '', mutedAccounts: '', selectedTopics: ['Entertainment', 'Music', 'Gaming', 'Education', 'Lifestyle'],
}

const everyoneFollowersNone = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'followers', label: 'People you follow' },
  { value: 'friends', label: 'Mutual friends' },
  { value: 'no_one', label: 'No one' },
]
const categories: Category[] = [
  {
    id: 'posts', title: 'Manage posts', description: 'Choose how people can view, interact with and reuse your content.',
    groups: [
      { title: 'Post permissions', controls: [
        { kind: 'select', key: 'postAudience', label: 'Default post visibility', description: 'Choose the default audience for new posts.', options: [
          { value: 'public', label: 'Everyone' }, { value: 'followers', label: 'Followers' }, { value: 'friends', label: 'Friends' }, { value: 'private', label: 'Only me' },
        ] },
        { kind: 'select', key: 'commentPermission', label: 'Who can comment', description: 'Default comment permission for new posts.', options: everyoneFollowersNone },
        { kind: 'toggle', key: 'postReuseEnabled', label: 'Allow post reuse', description: 'Allow eligible people to reuse or share your posts.' },
        { kind: 'toggle', key: 'postDownloadsEnabled', label: 'Allow downloads', description: 'Your download preference for supported post formats.' },
        { kind: 'toggle', key: 'mentionsEnabled', label: 'Allow mentions', description: 'Allow other people to mention your account.' },
        { kind: 'toggle', key: 'likedVideosVisible', label: 'Show liked videos', description: 'Allow your liked-video collection to be visible where supported.' },
        { kind: 'toggle', key: 'viewerHistoryVisible', label: 'Viewer history', description: 'Use viewer-history visibility where the feature is available.' },
        { kind: 'toggle', key: 'audienceControlsEnabled', label: 'Show audience controls when posting', description: 'Keep audience selection available on the publishing flow.' },
      ] },
    ],
  },
  {
    id: 'content', title: 'Content preferences', description: 'Shape recommendations and the content you see on TIKORA.',
    groups: [
      { title: 'Your For You feed', controls: [
        { kind: 'toggle', key: 'restrictedMode', label: 'Restricted Mode', description: 'Reduce exposure to content that may not be suitable for everyone.' },
        { kind: 'toggle', key: 'personalizedPostSuggestions', label: 'Personalized post suggestions', description: 'Use your selected interests to tailor suggested posts.' },
        { kind: 'toggle', key: 'postsFromFollowedAccounts', label: 'Posts from accounts you follow', description: 'Include posts from followed accounts in recommendations.' },
        { kind: 'toggle', key: 'postsFromPeopleYouMayKnow', label: 'People you may know', description: 'Allow account suggestions based on supported discovery signals.' },
        { kind: 'toggle', key: 'repostSuggestions', label: 'Reposts by others', description: 'Include reposts from other creators in your recommendations.' },
        { kind: 'toggle', key: 'postsYouMayLike', label: 'Posts you may like', description: 'Allow TIKORA to recommend posts based on your interests.' },
      ] },
    ],
  },
  {
    id: 'notifications', title: 'Notifications', description: 'Fine-tune notification types, delivery preferences and quiet hours.',
    groups: [
      { title: 'Delivery', controls: [
        { kind: 'toggle', key: 'inAppNotifications', label: 'In-app notifications', description: 'Show notifications in your TIKORA notification centre.' },
        { kind: 'select', key: 'notificationSchedule', label: 'Push notification schedule', description: 'Choose when scheduled push delivery is allowed.', options: [
          { value: 'always', label: 'Any time' }, { value: 'quiet_hours', label: 'Use quiet hours' }, { value: 'off', label: 'Pause scheduled notifications' },
        ] },
      ] },
      { title: 'Interactions', description: 'Use the master control to pause or resume all interaction alerts.', controls: [
        { kind: 'toggle', key: 'interactionNotifications', label: 'All interaction notifications', description: 'Master control for likes, saves, comments and other interactions.' },
        { kind: 'toggle', key: 'notifyLikes', label: 'Likes', description: 'When someone likes your content.', dependsOn: 'interactionNotifications' },
        { kind: 'toggle', key: 'notifySaves', label: 'Saves', description: 'When someone saves your content.', dependsOn: 'interactionNotifications' },
        { kind: 'toggle', key: 'notifyComments', label: 'Comments', description: 'When someone comments on your content.', dependsOn: 'interactionNotifications' },
        { kind: 'toggle', key: 'notifyNewFollowers', label: 'New followers', description: 'When someone follows your account.', dependsOn: 'interactionNotifications' },
        { kind: 'toggle', key: 'notifyReposts', label: 'Reposts', description: 'When someone reposts your content.', dependsOn: 'interactionNotifications' },
        { kind: 'toggle', key: 'notifyInteractedPosts', label: 'Posts you interacted with', description: 'Updates on posts you have engaged with.', dependsOn: 'interactionNotifications' },
        { kind: 'toggle', key: 'notifyStreaks', label: 'Streaks', description: 'Streak reminders and milestone updates.', dependsOn: 'interactionNotifications' },
        { kind: 'toggle', key: 'notifyMentions', label: 'Mentions', description: 'When someone mentions your account.', dependsOn: 'interactionNotifications' },
      ] },
      { title: 'Other notification categories', controls: [
        { kind: 'toggle', key: 'peopleYouMayKnowUpdates', label: 'People you may know', description: 'Account discovery suggestions.' },
        { kind: 'toggle', key: 'customizedUpdates', label: 'Customized updates', description: 'Personalized product news and feature updates.' },
        { kind: 'toggle', key: 'emailNotifications', label: 'Email notifications', description: 'Send eligible account notifications to your verified email.' },
        { kind: 'toggle', key: 'smsNotifications', label: 'SMS notifications', description: 'Send eligible alerts to a verified phone number, where available.' },
        { kind: 'toggle', key: 'notificationsFromTikoraAccounts', label: 'Notifications from other TIKORA accounts', description: 'Product and service updates from official TIKORA accounts.' },
      ] },
    ],
  },
  {
    id: 'messages', title: 'Messages & calls', description: 'Control direct-message alerts, previews and who can reach you by voice or video.',
    groups: [
      { title: 'Direct messages', controls: [
        { kind: 'toggle', key: 'directMessageNotifications', label: 'Direct message notifications', description: 'Notify you when eligible direct messages arrive.' },
        { kind: 'toggle', key: 'messagePreviews', label: 'Direct message previews', description: 'Show message content in notification previews.' },
        { kind: 'toggle', key: 'messageRequests', label: 'Message requests', description: 'Notify you about new message requests.' },
      ] },
      { title: 'Call permissions', controls: [
        { kind: 'select', key: 'voiceCallPolicy', label: 'Who can voice call you', description: 'Voice-call permission is managed separately from messages.', options: everyoneFollowersNone },
        { kind: 'select', key: 'videoCallPolicy', label: 'Who can video call you', description: 'Video-call permission is managed separately from voice calls.', options: everyoneFollowersNone },
        { kind: 'select', key: 'alertTone', label: 'Message and call alert tone', description: 'Choose the preferred alert tone for supported in-app alerts.', options: [
          { value: 'default', label: 'Default' }, { value: 'soft', label: 'Soft' }, { value: 'chime', label: 'Chime' }, { value: 'off', label: 'Off' },
        ] },
      ] },
    ],
  },
  {
    id: 'bulletin', title: 'Bulletin board', description: 'Manage bulletin-board updates and community activity alerts.',
    groups: [{ title: 'Bulletin notifications', controls: [
      { kind: 'toggle', key: 'bulletinNotifications', label: 'Bulletin board notifications', description: 'Master control for bulletin-board notifications.' },
      { kind: 'toggle', key: 'bulletinNewPosts', label: 'New bulletins', description: 'When a bulletin is published.', dependsOn: 'bulletinNotifications' },
      { kind: 'toggle', key: 'bulletinInvitations', label: 'Invitations', description: 'When you receive a bulletin invitation.', dependsOn: 'bulletinNotifications' },
      { kind: 'toggle', key: 'bulletinInteractions', label: 'Interactions', description: 'Reactions and replies to bulletin activity.', dependsOn: 'bulletinNotifications' },
      { kind: 'toggle', key: 'bulletinNewMembers', label: 'New members', description: 'When people join a bulletin you manage.', dependsOn: 'bulletinNotifications' },
    ] }],
  },
  {
    id: 'live', title: 'LIVE', description: 'Choose which LIVE events, creator and ranking updates reach you.',
    groups: [{ title: 'LIVE notifications', controls: [
      { kind: 'toggle', key: 'liveEventNotifications', label: 'LIVE events', description: 'Reminders for LIVE events you follow or are invited to.' },
      { kind: 'toggle', key: 'liveNotifications', label: 'LIVE notifications', description: 'Eligible creator LIVE-start and LIVE activity alerts.' },
      { kind: 'toggle', key: 'creatorRankingNotifications', label: 'Creator ranking notifications', description: 'Ranking milestones and creator leaderboard updates.' },
    ] }],
  },
  {
    id: 'monetization', title: 'Monetization', description: 'Manage creator-business and promotion-related notifications.',
    groups: [{ title: 'Business updates', controls: [
      { kind: 'toggle', key: 'promoteOrderUpdates', label: 'Promote order updates', description: 'Updates about eligible promotion orders.' },
      { kind: 'toggle', key: 'adsManagerUpdates', label: 'Ads Manager', description: 'Campaign and Ads Manager account updates.' },
      { kind: 'toggle', key: 'weeklyScreenTimeUpdates', label: 'Weekly screen-time updates', description: 'A weekly summary of your TIKORA screen time.' },
    ] }],
  },
  {
    id: 'wellbeing', title: 'Time & wellbeing', description: 'Build healthier routines and manage time spent on TIKORA.',
    groups: [{ title: 'Wellbeing reminders', controls: [
      { kind: 'toggle', key: 'familyPairingUpdates', label: 'Family Pairing updates', description: 'Preference for Family Pairing-related updates where Family Pairing is available.' },
      { kind: 'toggle', key: 'breakReminders', label: 'Break reminders', description: 'Allow break reminders from your screen-time settings.' },
    ] }],
  },
  {
    id: 'privacy', title: 'Privacy & safety', description: 'Review account visibility, discovery and personal-data preferences.',
    groups: [{ title: 'Discovery and privacy preferences', controls: [
      { kind: 'toggle', key: 'contactDiscovery', label: 'Suggest my account to contacts', description: 'Allow supported contact-based account suggestions.' },
      { kind: 'toggle', key: 'locationBasedSuggestions', label: 'Location-based suggestions', description: 'Use location-related signals for suggestions where permitted.' },
      { kind: 'toggle', key: 'personalizedAds', label: 'Personalized advertising', description: 'Allow advertising personalization where supported and permitted.' },
    ] }],
  },
  {
    id: 'playback', title: 'Playback & display', description: 'Personalize playback behaviour, appearance and accessibility.',
    groups: [
      { title: 'Playback', controls: [
        { kind: 'toggle', key: 'autoplay', label: 'Autoplay videos', description: 'Automatically play the next supported video.' },
        { kind: 'toggle', key: 'dataSaver', label: 'Data saver', description: 'Prefer reduced data use where the playback service supports it.' },
      ] },
      { title: 'Display and accessibility', controls: [
        { kind: 'toggle', key: 'reducedMotion', label: 'Reduce motion', description: 'Prefer reduced animation where supported.' },
        { kind: 'select', key: 'displayTheme', label: 'Appearance', description: 'Choose your preferred appearance.', options: [
          { value: 'system', label: 'Use device setting' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' },
        ] },
      ] },
    ],
  },
  {
    id: 'accessibility', title: 'Accessibility', description: 'Adjust TIKORA readability, contrast, motion and touch access while keeping system accessibility controls under your device settings.',
    groups: [
      { title: 'Vision', description: 'These preferences apply to the TIKORA interface and synchronize with your account.', controls: [
        { kind: 'select', key: 'fontScale', label: 'TIKORA font size', description: 'Increase text sizing in the TIKORA app. Device-wide font size remains controlled by Android or iOS.', options: [
          { value: 'normal', label: 'Standard' }, { value: 'large', label: 'Large' }, { value: 'extra-large', label: 'Extra large' },
        ] },
        { kind: 'toggle', key: 'highContrast', label: 'High contrast', description: 'Increase contrast of TIKORA panels, borders and secondary text.' },
      ] },
      { title: 'Physical and motor', description: 'Make common TIKORA controls easier to activate.', controls: [
        { kind: 'toggle', key: 'largeTouchTargets', label: 'Larger touch targets', description: 'Increase minimum size and spacing for TIKORA buttons and form controls.' },
        { kind: 'toggle', key: 'reducedMotion', label: 'Reduce motion', description: 'Reduce TIKORA transitions and animation effects.' },
      ] },
      { title: 'Hearing', description: 'Use Android/iOS system captions, hearing-device and audio accessibility controls where available. TIKORA does not replace those system services.', controls: [] },
      { title: 'Speech', description: 'Caller-name announcements are available in communication preferences. Speech recognition and voice access remain device-managed.', controls: [] },
      { title: 'Accessories', description: 'Use the TIKORA Connections screen to open supported Bluetooth, keyboard and connected-device settings.', controls: [] },
    ],
  },
]

const topics = ['Entertainment', 'Music', 'Gaming', 'Education', 'Lifestyle', 'Sports', 'Technology', 'Food', 'Travel', 'Comedy', 'Beauty', 'News']

function readPreferences(value: Json | null | undefined): Record<string, PreferenceValue> {
  const next = { ...defaultPreferences }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return next
  for (const key of Object.keys(next)) {
    const candidate = (value as Record<string, Json>)[key]
    if (typeof candidate === 'boolean' || typeof candidate === 'string' || (Array.isArray(candidate) && candidate.every((item) => typeof item === 'string'))) {
      next[key] = candidate as PreferenceValue
    }
  }
  return next
}

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const tier = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  return (value / Math.pow(1024, tier)).toFixed(tier === 0 ? 0 : 1) + ' ' + units[tier]
}

function ToggleRow({ control, value, disabled, onChange }: {
  control: Extract<Control, { kind: 'toggle' }>
  value: boolean
  disabled: boolean
  onChange: (value: boolean) => void
}) {
  return <div className="sp-setting-row">
    <span className="sp-setting-copy"><strong>{control.label}</strong><small>{control.description}</small></span>
    <button type="button" role="switch" aria-checked={value} aria-label={control.label} className={'sp-switch' + (value ? ' is-on' : '')} disabled={disabled} onClick={() => onChange(!value)}>
      <span />
    </button>
  </div>
}

export default function SettingsPrivacyCenter({
  session, onNotify, onOpenStudio, onOpenActivity, onOpenHelp, onOpenScreenTime, onRefreshFeed,
}: {
  session: Session | null
  onNotify: (message: string) => void
  onOpenStudio: () => void
  onOpenActivity: () => void
  onOpenHelp: () => void
  onOpenScreenTime: () => void
  onRefreshFeed: () => void
}) {
  const [preferences, setPreferences] = useState<Record<string, PreferenceValue>>(defaultPreferences)
  const preferencesRef = useRef<Record<string, PreferenceValue>>(defaultPreferences)
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const [loading, setLoading] = useState(Boolean(session))
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [activeCategory, setActiveCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [filterDraft, setFilterDraft] = useState('')
  const [mutedDraft, setMutedDraft] = useState('')
  const [storageUsage, setStorageUsage] = useState<number | null>(null)
  const [storageQuota, setStorageQuota] = useState<number | null>(null)
  const [clearingCache, setClearingCache] = useState(false)
  const [clearingDownloads, setClearingDownloads] = useState(false)

  useEffect(() => {
    let cancelled = false
    if (!session || !supabase) {
      setLoading(false)
      preferencesRef.current = { ...defaultPreferences }
      setPreferences({ ...defaultPreferences })
      return
    }
    setLoading(true)
    const loadSavedPreferences = async () => {
      const [accountResult, recommendationResult] = await Promise.all([
        supabase!.from('account_preferences').select('advanced_settings').eq('user_id', session.user.id).maybeSingle(),
        supabase!.from('user_recommendation_preferences').select('interest_topics').eq('user_id', session.user.id).maybeSingle(),
      ])
      if (cancelled) return
      if (accountResult.error) setSaveError('Advanced preferences could not be loaded. Apply migration 230 and try again.')
      if (recommendationResult.error) setSaveError('Your saved recommendation topics could not be loaded.')
      const saved = readPreferences(accountResult.data?.advanced_settings)
      if (recommendationResult.data) saved.selectedTopics = recommendationResult.data.interest_topics ?? []
      preferencesRef.current = saved
      setPreferences(saved)
      setFilterDraft(String(saved.filterKeywords ?? ''))
      setMutedDraft(String(saved.mutedAccounts ?? ''))
      setLoading(false)
    }
    void loadSavedPreferences()
    return () => { cancelled = true }
  }, [session?.user.id])

  const refreshStorage = useCallback(async () => {
    try {
      if (!navigator.storage?.estimate) return
      const estimate = await navigator.storage.estimate()
      setStorageUsage(typeof estimate.usage === 'number' ? estimate.usage : null)
      setStorageQuota(typeof estimate.quota === 'number' ? estimate.quota : null)
    } catch {
      setStorageUsage(null)
      setStorageQuota(null)
    }
  }, [])

  useEffect(() => { void refreshStorage() }, [refreshStorage])
  useEffect(() => {
    const root = document.documentElement
    root.dataset.tikoraFontScale = String(preferences.fontScale ?? 'normal')
    root.dataset.tikoraHighContrast = preferences.highContrast === true ? 'true' : 'false'
    root.dataset.tikoraLargeTouchTargets = preferences.largeTouchTargets === true ? 'true' : 'false'
    root.dataset.tikoraReducedMotion = preferences.reducedMotion === true ? 'true' : 'false'
  }, [preferences.fontScale, preferences.highContrast, preferences.largeTouchTargets, preferences.reducedMotion])


  const persist = useCallback((next: Record<string, PreferenceValue>) => {
    if (!session || !supabase) return
    setSaving(true)
    setSaveError('')
    const task = saveQueue.current.catch(() => undefined).then(async () => {
      const { error } = await supabase!.from('account_preferences').upsert({
        user_id: session.user.id,
        advanced_settings: next as unknown as Json,
      }, { onConflict: 'user_id' })
      if (error) throw error
    })
    saveQueue.current = task
    void task.then(() => {
      if (preferencesRef.current === next) setSaving(false)
    }).catch((error: unknown) => {
      setSaving(false)
      setSaveError(error instanceof Error ? error.message : 'Your setting could not be saved.')
    })
  }, [session?.user.id])

  const setPreference = useCallback((key: string, value: PreferenceValue) => {
    const next = { ...preferencesRef.current, [key]: value }
    preferencesRef.current = next
    setPreferences(next)
    persist(next)
  }, [persist])

  const matchingCategories = useMemo(() => categories.filter((category) => {
    if (activeCategory !== 'all' && category.id !== activeCategory) return false
    if (!search.trim()) return true
    const query = search.trim().toLowerCase()
    return category.title.toLowerCase().includes(query) || category.description.toLowerCase().includes(query)
      || category.groups.some((group) => group.title.toLowerCase().includes(query) || group.controls.some((control) => (control.label + ' ' + control.description).toLowerCase().includes(query)))
  }), [activeCategory, search])

  const saveTextPreferences = async () => {
    const next: Record<string, PreferenceValue> = {
      ...preferencesRef.current,
      filterKeywords: filterDraft.slice(0, 2000),
      mutedAccounts: mutedDraft.slice(0, 2000),
    }
    const topicValue = next['selectedTopics']
    const interestTopics: string[] = Array.isArray(topicValue)
      ? topicValue.filter((topic): topic is string => typeof topic === 'string')
      : []
    preferencesRef.current = next
    setPreferences(next)
    if (!session || !supabase) return
    persist(next)
    setSaving(true)
    try {
      await saveQueue.current
      const { error } = await supabase.from('user_recommendation_preferences').upsert({
        user_id: session.user.id,
        interest_topics: interestTopics,
      }, { onConflict: 'user_id' })
      if (error) throw error
      onNotify('Your content preferences and recommendation topics were saved.')
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Your content preferences could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function clearTikoraCache() {
    if (!window.confirm('Clear TIKORA cache files for this site? Your account, posts and offline downloads will not be deleted.')) return
    setClearingCache(true)
    try {
      if ('caches' in window) {
        const keys = await window.caches.keys()
        await Promise.all(keys.filter((key) => key.toLowerCase().startsWith('tikora-cache-')).map((key) => window.caches.delete(key)))
      }
      for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
        const key = window.localStorage.key(index)
        if (key?.startsWith('tikora.cache.')) window.localStorage.removeItem(key)
      }
      await refreshStorage()
      onNotify('TIKORA cache cleared. Your account data and offline videos were preserved.')
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'TIKORA cache could not be cleared.')
    } finally {
      setClearingCache(false)
    }
  }

  async function clearOfflineDownloads() {
    if (!window.confirm('Permanently remove all TIKORA offline videos saved on this device? This does not delete the original posts.')) return
    setClearingDownloads(true)
    try {
      if (typeof indexedDB !== 'undefined' && indexedDB.databases) {
        const databases = await indexedDB.databases()
        if (databases.some((database) => database.name === 'tikora-offline-media')) {
          await new Promise<void>((resolve, reject) => {
            const request = indexedDB.deleteDatabase('tikora-offline-media')
            request.onsuccess = () => resolve()
            request.onerror = () => reject(request.error ?? new Error('Offline downloads could not be cleared.'))
            request.onblocked = () => reject(new Error('Close other TIKORA tabs before clearing offline downloads.'))
          })
        }
      } else {
        throw new Error('This browser does not support safe offline-download cleanup. Remove videos from Offline Videos instead.')
      }
      await refreshStorage()
      onNotify('TIKORA offline downloads were cleared from this device.')
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Offline downloads could not be cleared.')
    } finally {
      setClearingDownloads(false)
    }
  }

  const usagePercent = storageUsage !== null && storageQuota ? Math.min(100, Math.round(storageUsage / storageQuota * 100)) : 0

  return <div className="page-stack settings-privacy-center">
    <section className="sp-hero panel-card">
      <div className="sp-hero-copy"><span className="eyebrow">YOUR ACCOUNT · PRIVACY · PERSONALIZATION</span><h2>Settings &amp; Privacy Centre</h2><p>One place to manage your TIKORA experience, communication, safety and device preferences.</p></div>
      <div className="sp-hero-state"><span className={session ? 'sp-status-dot is-ready' : 'sp-status-dot'} />{session ? 'Account settings' : 'Sign in to sync settings'}</div>
    </section>

    <section className="panel-card sp-search-panel">
      <label className="sp-search-label" htmlFor="sp-settings-search">Search settings</label>
      <input id="sp-settings-search" className="text-field" type="search" value={search} onChange={(event) => { setSearch(event.target.value); setActiveCategory('all') }} placeholder="Search privacy, notifications, messages, playback…" />
      <div className="sp-category-nav" aria-label="Settings categories">
        <button type="button" className={activeCategory === 'all' ? 'is-active' : ''} onClick={() => setActiveCategory('all')}>All settings</button>
        {categories.map((category) => <button type="button" key={category.id} className={activeCategory === category.id ? 'is-active' : ''} onClick={() => { setActiveCategory(category.id); setSearch('') }}>{category.title}</button>)}
      </div>
    </section>

    {loading && <section className="panel-card"><p className="studio-note">Loading your saved preferences…</p></section>}
    {!loading && !session && <section className="panel-card"><p className="studio-note">Sign in to save settings to your TIKORA account and synchronize them across devices.</p></section>}
    {matchingCategories.map((category) => <section className="panel-card sp-category-card" key={category.id} id={'settings-' + category.id}>
      <div className="sp-category-heading"><div><span className="eyebrow">SETTINGS CATEGORY</span><h3>{category.title}</h3><p>{category.description}</p></div><span className="sp-category-count">{category.groups.reduce((total, group) => total + group.controls.length, 0)} controls</span></div>
      {category.groups.map((group) => <div className="sp-control-group" key={group.title}>
        <div className="sp-group-heading"><strong>{group.title}</strong>{group.description && <small>{group.description}</small>}</div>
        {group.controls.map((control) => control.kind === 'toggle'
          ? <ToggleRow key={control.key} control={control} value={Boolean(preferences[control.key])} disabled={!session || loading || (control.dependsOn ? !preferences[control.dependsOn] : false)} onChange={(value) => setPreference(control.key, value)} />
          : <div className="sp-setting-row sp-select-row" key={control.key}><span className="sp-setting-copy"><strong>{control.label}</strong><small>{control.description}</small></span><select className="text-field" aria-label={control.label} value={String(preferences[control.key] ?? '')} disabled={!session || loading} onChange={(event) => setPreference(control.key, event.target.value)}>{control.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
        )}
      </div>)}
    </section>)}

    {(activeCategory === 'all' || activeCategory === 'content') && (!search || 'filter keywords muted accounts manage topics'.includes(search.toLowerCase())) && <section className="panel-card sp-category-card">
      <div className="sp-category-heading"><div><span className="eyebrow">PERSONALIZATION TOOLS</span><h3>Fine-tune your feed</h3><p>Maintain your keyword filters, muted-account list and preferred topics.</p></div></div>
      <label className="field-label" htmlFor="sp-filter-keywords">Filter keywords</label>
      <textarea id="sp-filter-keywords" className="text-area" rows={3} maxLength={2000} value={filterDraft} onChange={(event) => setFilterDraft(event.target.value)} placeholder="Separate words or phrases with commas" disabled={!session} />
      <label className="field-label" htmlFor="sp-muted-accounts">Muted accounts</label>
      <textarea id="sp-muted-accounts" className="text-area" rows={2} maxLength={2000} value={mutedDraft} onChange={(event) => setMutedDraft(event.target.value)} placeholder="Add account usernames, separated by commas" disabled={!session} />
      <div className="sp-topics-label"><strong>Manage topics</strong><small>Select the topics you want to see more often.</small></div>
      <div className="sp-topic-chips">{topics.map((topic) => {
        const selected = (preferences.selectedTopics as string[]).includes(topic)
        return <button type="button" key={topic} className={selected ? 'is-selected' : ''} aria-pressed={selected} disabled={!session} onClick={() => setPreference('selectedTopics', selected ? (preferences.selectedTopics as string[]).filter((item) => item !== topic) : [...preferences.selectedTopics as string[], topic])}>{topic}</button>
      })}</div>
      <div className="sp-content-actions"><button type="button" className="button button-primary sp-save-lists" disabled={!session || saving} onClick={saveTextPreferences}>Save content preferences</button><button type="button" className="button button-outline" disabled={!session} onClick={onRefreshFeed}>Refresh your For You feed</button></div>
      <p className="sp-helper-note">Keyword and muted-account lists are saved to your account. They are preference data; filtering and muting enforcement must be applied by the relevant feed and account services.</p>
    </section>}

    {(activeCategory === 'all' || activeCategory === 'notifications') && <section className="panel-card sp-category-card">
      <div className="sp-category-heading"><div><span className="eyebrow">SCHEDULE</span><h3>Push notification quiet hours</h3><p>Set the time window when scheduled notifications should be paused.</p></div></div>
      <div className="sp-time-grid">
        <label className="field-label">Quiet hours start<input className="text-field" type="time" value={String(preferences.quietStart)} disabled={!session || preferences.notificationSchedule !== 'quiet_hours'} onChange={(event) => setPreference('quietStart', event.target.value)} /></label>
        <label className="field-label">Quiet hours end<input className="text-field" type="time" value={String(preferences.quietEnd)} disabled={!session || preferences.notificationSchedule !== 'quiet_hours'} onChange={(event) => setPreference('quietEnd', event.target.value)} /></label>
      </div>
      <p className="sp-helper-note">This stores your preferred quiet-hour schedule. Actual background push delivery also depends on device permissions and the configured push-delivery provider.</p>
    </section>}

    <section className="panel-card sp-category-card">
      <div className="sp-category-heading"><div><span className="eyebrow">QUICK ACCESS</span><h3>Account tools</h3><p>Open the dedicated TIKORA tools for actions that need their own workflow.</p></div></div>
      <div className="sp-action-grid">
        <button type="button" onClick={onOpenStudio}><strong>Manage posts</strong><small>Open your publishing studio</small><span>Open →</span></button>
        <button type="button" onClick={onOpenActivity}><strong>Activity Centre</strong><small>Review your account activity</small><span>Open →</span></button>
        <button type="button" onClick={onOpenScreenTime}><strong>Time &amp; wellbeing</strong><small>Manage screen-time limits and reminders</small><span>Open →</span></button>
        <button type="button" onClick={onOpenHelp}><strong>Help Centre</strong><small>Find support and troubleshooting</small><span>Open →</span></button>
      </div>
      <p className="sp-helper-note">Recently deleted content, Family Pairing and some privacy actions require dedicated product workflows and server-side enforcement. These are not represented as completed by preference switches.</p>
    </section>

    <section className="panel-card sp-category-card" id="settings-site-storage">
      <div className="sp-category-heading"><div><span className="eyebrow">DEVICE STORAGE</span><h3>Free up space</h3><p>Review browser-reported storage for this TIKORA site and clear separate local data types.</p></div><button type="button" className="button button-soft" onClick={() => void refreshStorage()}>Refresh</button></div>
      <div className="sp-storage-summary"><div><strong>{storageUsage === null ? 'Unavailable' : formatBytes(storageUsage)}</strong><small>Used on this site origin</small></div><div><strong>{storageQuota === null ? 'Unavailable' : formatBytes(storageQuota)}</strong><small>Estimated site quota</small></div><div><strong>{usagePercent}%</strong><small>Estimated usage</small></div></div>
      <div className="sp-storage-track" role="img" aria-label={storageUsage === null ? 'Storage usage unavailable' : usagePercent + ' percent of estimated site storage used'}><span style={{ width: usagePercent + '%' }} /></div>
      <div className="sp-storage-actions">
        <div><strong>Cache files</strong><small>Clears only TIKORA-prefixed cache entries and tikora.cache local keys.</small><button type="button" className="button button-outline" disabled={clearingCache} onClick={() => void clearTikoraCache()}>{clearingCache ? 'Clearing…' : 'Clear cache'}</button></div>
        <div><strong>Offline downloads</strong><small>Removes locally saved offline videos. Original posts remain on TIKORA.</small><button type="button" className="button button-outline" disabled={clearingDownloads} onClick={() => void clearOfflineDownloads()}>{clearingDownloads ? 'Clearing…' : 'Clear downloads'}</button></div>
      </div>
      <p className="sp-helper-note">The browser storage estimate may include other site data. TIKORA does not delete account records or original posts from this screen.</p>
    </section>

    <footer className="sp-footer" aria-live="polite">
      <span>{loading ? 'Loading preferences…' : saving ? 'Saving changes…' : saveError ? 'Some changes could not be saved' : session ? 'Settings synchronized to your TIKORA account when saved.' : 'Sign in to synchronize settings.'}</span>
      {saveError && <span className="sp-error">{saveError}</span>}
    </footer>
  </div>
}
