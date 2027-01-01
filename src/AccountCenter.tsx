import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './account-center.css'
import { TikoraIcon3D } from './TikoraIcon3D'

type BaseProps = { session: Session | null; onNotify: (message: string) => void }

export function VerifiedCreatorMark({ userId }: { userId: string | null }) {
  const [verified, setVerified] = useState(false)
  const [livePro, setLivePro] = useState(false)
  useEffect(() => {
    let cancelled = false
    setVerified(false)
    setLivePro(false)
    if (!userId || !supabase) return
    void Promise.all([
      supabase.from('verified_creator_accounts').select('user_id').eq('user_id', userId).maybeSingle(),
      supabase.from('user_badges').select('badge_id').eq('user_id', userId).eq('badge_id', 'live_pro').maybeSingle(),
    ]).then(([verifiedResult, liveProResult]) => {
      if (cancelled) return
      if (!verifiedResult.error) setVerified(Boolean(verifiedResult.data))
      if (!liveProResult.error) setLivePro(Boolean(liveProResult.data))
    })
    return () => { cancelled = true }
  }, [userId])
  return <>
    {verified && <span className="verified" title="Tikora verified creator" aria-label="Tikora verified creator"><TikoraIcon3D name="admin" size={15} /></span>}
    {livePro && <span className="live-pro-profile-mark" title="Tikora Live Pro creator" aria-label="Tikora Live Pro creator">LIVE PRO</span>}
  </>
}

export function VerificationCenter({ session, onNotify }: BaseProps) {
  const [verified, setVerified] = useState(false)
  const [requestStatus, setRequestStatus] = useState('')
  const [evidenceUrl, setEvidenceUrl] = useState('')
  const [statement, setStatement] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setVerified(false)
    setRequestStatus('')
    if (!session || !supabase) { setLoading(false); return }
    setLoading(true)
    void Promise.all([
      supabase.from('verified_creator_accounts').select('user_id').eq('user_id', session.user.id).maybeSingle(),
      supabase.from('verification_requests').select('status,created_at').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(1),
    ]).then(([verifiedResult, requestResult]) => {
      if (cancelled) return
      if (verifiedResult.error || requestResult.error) {
        setError('Verification is not available yet. Apply Tikora migration 025 and reload.')
      } else {
        setVerified(Boolean(verifiedResult.data))
        setRequestStatus(requestResult.data?.[0]?.status ?? '')
        setError('')
      }
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [session?.user.id])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !supabase || saving || verified) return
    setSaving(true)
    setError('')
    try {
      const { data, error: requestError } = await supabase.rpc('submit_tikora_verification_request', {
        p_evidence_url: evidenceUrl.trim(),
        p_statement: statement.trim(),
      })
      if (requestError) throw requestError
      if (!data) throw new Error('Tikora did not confirm the verification request.')
      setRequestStatus('pending')
      setEvidenceUrl('')
      setStatement('')
      onNotify('Verification request submitted for manual review.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Verification request could not be submitted.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="page-stack account-center-page">
    <section className="panel-card">
      <span className="eyebrow">CREATOR IDENTITY</span><h2>Verification</h2>
      <p className="studio-muted">Tikora verification is granted only after a manual review. Submitting a link does not guarantee approval.</p>
      {!session ? <p className="account-center-note">Sign in to request verification.</p> : loading ? <p className="account-center-note">Checking your account status…</p> : verified
        ? <p className="account-center-success"><TikoraIcon3D name="shield" size={17} /> This account is verified by Tikora.</p>
        : requestStatus === 'pending'
          ? <p className="account-center-note">Your request is pending manual review. You cannot grant yourself a verification badge.</p>
          : <form className="account-center-form" onSubmit={submit}>
              <label className="field-label" htmlFor="tikora-verification-url">Official website or public social profile</label>
              <input id="tikora-verification-url" className="text-field" type="url" required maxLength={500} value={evidenceUrl} onChange={(event) => setEvidenceUrl(event.target.value)} placeholder="https://…" />
              <label className="field-label" htmlFor="tikora-verification-statement">Why should this creator be verified?</label>
              <textarea id="tikora-verification-statement" className="text-area" rows={4} maxLength={1000} value={statement} onChange={(event) => setStatement(event.target.value)} placeholder="Describe the public identity and independent sources that confirm it." />
              <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Submitting…' : 'Submit for review'}</button>
            </form>}
      {error && <p className="account-center-error" role="alert">{error}</p>}
      <p className="account-center-note">Do not submit passwords, payment details, government ID numbers or other sensitive documents through this form. Tikora's review team must verify the linked public identity independently.</p>
    </section>
  </div>
}

export function AccountLegacyCenter({ session, onNotify }: BaseProps) {
  const [contactUsername, setContactUsername] = useState('')
  const [instructions, setInstructions] = useState('')
  const [savedContactId, setSavedContactId] = useState<string | null>(null)
  const [savedContactUsername, setSavedContactUsername] = useState('')
  const [savedConsentStatus, setSavedConsentStatus] = useState('none')
  const [incomingNominations, setIncomingNominations] = useState<Array<{ user_id: string; username: string; instructions: string }>>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [responding, setResponding] = useState<string | null>(null)
  const [error, setError] = useState('')
  const legacyDb = supabase as any

  useEffect(() => {
    let cancelled = false
    setSavedContactId(null)
    setSavedContactUsername('')
    setContactUsername('')
    setSavedConsentStatus('none')
    setIncomingNominations([])
    if (!session || !legacyDb) { setLoading(false); return }
    setLoading(true)
    void Promise.all([
      legacyDb.from('account_legacy_contacts')
        .select('legacy_contact_user_id,instructions,contact_consent_status,contact_accepted_at')
        .eq('user_id', session.user.id).maybeSingle(),
      legacyDb.from('account_legacy_contacts')
        .select('user_id,instructions')
        .eq('legacy_contact_user_id', session.user.id)
        .eq('contact_consent_status', 'pending'),
    ]).then(async ([ownResult, incomingResult]: any[]) => {
      if (cancelled) return
      if (ownResult.error || incomingResult.error) {
        setError(ownResult.error?.message ?? incomingResult.error?.message ?? 'Account Legacy settings could not be loaded.')
        setLoading(false)
        return
      }
      const own = ownResult.data
      if (own) {
        setSavedContactId(own.legacy_contact_user_id)
        setInstructions(own.instructions ?? '')
        setSavedConsentStatus(own.contact_consent_status ?? (own.legacy_contact_user_id ? 'pending' : 'none'))
        if (own.legacy_contact_user_id) {
          const { data: profile } = await legacyDb.from('profiles').select('username').eq('id', own.legacy_contact_user_id).maybeSingle()
          if (!cancelled) {
            setSavedContactUsername(profile?.username ?? '')
            setContactUsername(profile?.username ?? '')
          }
        }
      }
      const nominations = incomingResult.data ?? []
      if (nominations.length) {
        const { data: profiles } = await legacyDb.from('profiles').select('id,username').in('id', nominations.map((item: any) => item.user_id))
        const names = new Map((profiles ?? []).map((profile: any) => [profile.id, profile.username]))
        if (!cancelled) setIncomingNominations(nominations.map((item: any) => ({
          user_id: item.user_id,
          username: String(names.get(item.user_id) ?? 'TIKORA member'),
          instructions: item.instructions ?? '',
        })))
      }
      if (!cancelled) setLoading(false)
    }).catch((loadError: unknown) => {
      if (!cancelled) {
        setError(loadError instanceof Error ? loadError.message : 'Account Legacy settings could not be loaded.')
        setLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [session?.user.id])

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !legacyDb || saving) return
    setSaving(true)
    setError('')
    try {
      const { data, error: saveError } = await legacyDb.rpc('set_tikora_account_legacy_contact', {
        p_contact_username: contactUsername.trim(),
        p_instructions: instructions.trim(),
      })
      if (saveError) throw saveError
      if (!data) throw new Error('Tikora did not confirm the legacy contact update.')
      if (!contactUsername.trim()) {
        setSavedContactId(null)
        setSavedContactUsername('')
        setSavedConsentStatus('none')
      } else {
        setSavedContactUsername(contactUsername.trim().replace(/^@/, ''))
        setSavedContactId('saved')
        setSavedConsentStatus('pending')
      }
      onNotify(contactUsername.trim() ? 'Legacy contact nomination saved. The contact must accept before being listed as a consenting contact.' : 'Legacy contact cleared.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Legacy contact could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  async function respondToNomination(userId: string, accept: boolean) {
    if (!session || !legacyDb || responding) return
    setResponding(userId)
    setError('')
    try {
      const { error: responseError } = await legacyDb.from('account_legacy_contacts')
        .update({
          contact_consent_status: accept ? 'accepted' : 'declined',
          contact_accepted_at: accept ? new Date().toISOString() : null,
        })
        .eq('user_id', userId)
        .eq('legacy_contact_user_id', session.user.id)
        .eq('contact_consent_status', 'pending')
      if (responseError) throw responseError
      setIncomingNominations((current) => current.filter((item) => item.user_id !== userId))
      onNotify(accept ? 'You accepted the Legacy Contact nomination. This does not grant account access or transfer ownership.' : 'Legacy Contact nomination declined.')
    } catch (responseError) {
      setError(responseError instanceof Error ? responseError.message : 'Your Legacy Contact response could not be saved.')
    } finally {
      setResponding(null)
    }
  }

  return <div className="page-stack account-center-page">
    {incomingNominations.map((nomination) => <section className="panel-card" key={nomination.user_id}>
      <span className="eyebrow">LEGACY CONTACT REQUEST</span><h2>You've been nominated</h2>
      <p className="studio-muted">@{nomination.username} nominated you as their TIKORA Legacy Contact.</p>
      {nomination.instructions && <p className="account-center-note">Instructions: {nomination.instructions}</p>}
      <p className="account-center-note">Accepting confirms that you are willing to be contacted for a separate identity and legal review if the account owner cannot manage their account. It does not give you login access, ownership, payment authority or private-message access.</p>
      <div className="account-center-actions">
        <button className="button button-primary" type="button" disabled={responding === nomination.user_id} onClick={() => void respondToNomination(nomination.user_id, true)}>Accept nomination</button>
        <button className="button button-outline" type="button" disabled={responding === nomination.user_id} onClick={() => void respondToNomination(nomination.user_id, false)}>Decline</button>
      </div>
    </section>)}
    <section className="panel-card">
      <span className="eyebrow">ACCOUNT CONTINUITY</span><h2>Account Legacy</h2>
      <p className="studio-muted">Nominate another TIKORA username as a trusted contact for a future, separately reviewed account-legacy process.</p>
      {!session ? <p className="account-center-note">Sign in to manage your legacy contact.</p> : loading ? <p className="account-center-note">Loading legacy settings…</p> : <>
        <p className="account-center-note">{savedContactId ? 'Saved contact: @' + savedContactUsername + ' · consent: ' + savedConsentStatus : 'No legacy contact is currently nominated.'}</p>
        <form className="account-center-form" onSubmit={save}>
          <label className="field-label" htmlFor="tikora-legacy-contact">Trusted TIKORA username</label>
          <input id="tikora-legacy-contact" className="text-field" maxLength={24} value={contactUsername} onChange={(event) => setContactUsername(event.target.value.replace(/^@/, '').replace(/[^a-zA-Z0-9_.]/g, ''))} placeholder="username (leave blank to clear)" />
          <label className="field-label" htmlFor="tikora-legacy-instructions">Instructions (optional)</label>
          <textarea id="tikora-legacy-instructions" className="text-area" rows={3} maxLength={1000} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Add non-sensitive instructions for the review team." />
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save legacy contact'}</button>
        </form>
      </>}
      {error && <p className="account-center-error" role="alert">{error}</p>}
      <p className="account-center-note">Nomination and acceptance do not grant account access, transfer ownership, authorize withdrawals or automatically memorialize/deactivate an account. Any future action requires a separate identity and legal review by TIKORA. Do not put passwords, financial details or private documents here.</p>
    </section>
  </div>
}

export function AccountSecurityCenter({ session, profileUsername, onNotify, onSwitchAccount, onSignedOut }: BaseProps & {
  profileUsername: string
  onSwitchAccount: () => void
  onSignedOut: () => void
}) {
  const [status, setStatus] = useState<'active' | 'deactivated'>('active')
  const [loading, setLoading] = useState(false)
  const [deactivateConfirm, setDeactivateConfirm] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    if (!session || !supabase) { setStatus('active'); return }
    setLoading(true)
    void supabase.from('account_lifecycle').select('status').eq('user_id', session.user.id).maybeSingle()
      .then(({ data, error: loadError }) => {
        if (cancelled) return
        if (loadError) setError('Account lifecycle controls are not ready. Apply Tikora migration 025.')
        else setStatus(data?.status === 'deactivated' ? 'deactivated' : 'active')
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [session?.user.id])

  async function deactivate() {
    if (!supabase || !session || deactivateConfirm.trim().toUpperCase() !== 'DEACTIVATE' || busy) return
    setBusy(true)
    setError('')
    const { data, error: rpcError } = await supabase.rpc('deactivate_tikora_account')
    if (rpcError || data !== true) {
      setError(rpcError?.message ?? 'Tikora did not confirm account deactivation.')
      setBusy(false)
      return
    }
    setStatus('deactivated')
    setDeactivateConfirm('')
    onNotify('Account deactivated. Your public profile and content are now hidden. Sign out to finish this step.')
    await supabase.auth.signOut()
    onSignedOut()
    setBusy(false)
  }

  async function reactivate() {
    if (!supabase || !session || busy) return
    setBusy(true)
    setError('')
    const { data, error: rpcError } = await supabase.rpc('reactivate_tikora_account')
    if (rpcError || data !== true) setError(rpcError?.message ?? 'Tikora did not confirm account reactivation.')
    else { setStatus('active'); onNotify('Your Tikora account is active again.') }
    setBusy(false)
  }

  async function permanentlyDelete() {
    if (!supabase || !session || deleteConfirm.trim().toLowerCase() !== profileUsername.trim().toLowerCase() || !profileUsername.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const { data, error: deleteError } = await supabase.functions.invoke('delete-tikora-account', {
        body: { confirmation: profileUsername.trim() },
      })
      if (deleteError || !data?.success) throw new Error(data?.error ?? deleteError?.message ?? 'Account deletion could not be confirmed.')
      await supabase.auth.signOut()
      onNotify('Your Tikora account deletion was completed.')
      onSignedOut()
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Account deletion could not be completed.')
    } finally {
      setBusy(false)
      setDeleteConfirm('')
    }
  }

  return <div className="page-stack account-center-page">
    <section className="panel-card">
      <span className="eyebrow">ACCOUNT ACCESS</span><h2>Add or sign into another account</h2>
      <p className="studio-muted">Add another Tikora account without signing out of the accounts already saved on this device. Use Your accounts above to switch between active sessions or remove a saved account from this device.</p>
      <button type="button" className="button button-outline" disabled={!session || busy} onClick={onSwitchAccount}>Add another account</button>
    </section>
    <section className="panel-card">
      <span className="eyebrow">ACCOUNT STATUS</span><h2>Deactivate account</h2>
      {loading ? <p className="account-center-note">Checking account status…</p> : status === 'deactivated'
        ? <><p className="account-center-note">This account is deactivated. Its profile, posts, comments and public LIVE listings are hidden from other users.</p><button type="button" className="button button-primary" disabled={busy || !session} onClick={() => void reactivate()}>{busy ? 'Updating…' : 'Reactivate account'}</button></>
        : <>
          <p className="studio-muted">Deactivation hides the account's public profile and core content. It does not permanently delete the account or remove all historical data.</p>
          <label className="field-label" htmlFor="tikora-deactivate-confirm">Type DEACTIVATE to continue</label>
          <input id="tikora-deactivate-confirm" className="text-field" value={deactivateConfirm} onChange={(event) => setDeactivateConfirm(event.target.value)} placeholder="DEACTIVATE" />
          <button type="button" className="button button-outline" disabled={!session || busy || deactivateConfirm.trim().toUpperCase() !== 'DEACTIVATE'} onClick={() => void deactivate()}>{busy ? 'Deactivating…' : 'Deactivate account'}</button>
        </>}
    </section>
    <section className="panel-card account-center-danger">
      <span className="eyebrow">PERMANENT ACTION</span><h2>Delete account permanently</h2>
      <p className="studio-muted">This removes the authenticated account and database records linked by cascade. It cannot be undone. Deactivate the account first, then type your exact username to confirm deletion.</p>
      <label className="field-label" htmlFor="tikora-delete-confirm">Confirm username: @{profileUsername || '—'}</label>
      <input id="tikora-delete-confirm" className="text-field" value={deleteConfirm} onChange={(event) => setDeleteConfirm(event.target.value)} placeholder={profileUsername || 'username'} />
      <button type="button" className="button button-danger" disabled={!session || status !== 'deactivated' || busy || !profileUsername || deleteConfirm.trim().toLowerCase() !== profileUsername.trim().toLowerCase()} onClick={() => void permanentlyDelete()}>{busy ? 'Deleting…' : 'Delete account permanently'}</button>
      {status !== 'deactivated' && <p className="account-center-note">Deactivate first to create a separate pause before the irreversible deletion step.</p>}
    </section>
    {error && <p className="account-center-error" role="alert">{error}</p>}
  </div>
}

export function MonetizationCenter({ session, liveGiftCoins, liveGiftCount, onOpenFanClub, onOpenStudio }: BaseProps & {
  liveGiftCoins: number
  liveGiftCount: number
  onOpenFanClub: () => void
  onOpenStudio: () => void
}) {
  type PostDailyAnalytics = { report_date: string; posts_published: number; view_events: number; unique_post_viewers: number; watch_seconds: number; likes: number; comments: number; reposts: number }
  type LiveDailyAnalytics = { report_date: string; live_sessions: number; viewer_sessions: number; live_watch_seconds: number }
  const [videoGiftCoins, setVideoGiftCoins] = useState(0)
  const [videoGiftCount, setVideoGiftCount] = useState(0)
  const [postAnalytics, setPostAnalytics] = useState<PostDailyAnalytics[] | null>(null)
  const [liveAnalytics, setLiveAnalytics] = useState<LiveDailyAnalytics[] | null>(null)
  const [publishingStats, setPublishingStats] = useState<{ published: number; scheduled: number; drafts: number } | null>(null)
  const [publishingError, setPublishingError] = useState('')
  const [analyticsError, setAnalyticsError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setVideoGiftCoins(0)
    setVideoGiftCount(0)
    setPostAnalytics(null)
    setLiveAnalytics(null)
    setPublishingStats(null)
    setPublishingError('')
    setAnalyticsError('')
    if (!session) { setLoading(false); return }
    if (!supabase) {
      setError('Creator Centre reporting is not configured in this app environment.')
      setAnalyticsError('Creator analytics are unavailable because the app database connection is not configured.')
      setPublishingError('Publishing counts are unavailable because the app database connection is not configured.')
      setLoading(false)
      return
    }
    setLoading(true)
    void Promise.all([
      supabase.rpc('get_tikora_video_gift_summary'),
      supabase.rpc('get_tikora_creator_post_analytics', { p_days: 30 }),
      supabase.rpc('get_tikora_creator_live_analytics', { p_days: 30 }),
      supabase.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', session.user.id).eq('status', 'published'),
      supabase.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', session.user.id).eq('status', 'scheduled'),
      supabase.from('post_drafts').select('id', { count: 'exact', head: true }).eq('owner_id', session.user.id),
    ]).then(([giftResult, postResult, liveResult, publishedResult, scheduledResult, draftsResult]) => {
      if (cancelled) return
      if (giftResult.error) setError('Video gift reporting is unavailable. Check that the deployed database includes the existing video-gift reporting migration.')
      else {
        const summary = (Array.isArray(giftResult.data) ? giftResult.data[0] : giftResult.data) as { gross_gift_coins?: number; gift_count?: number } | null
        setVideoGiftCoins(Number(summary?.gross_gift_coins ?? 0))
        setVideoGiftCount(Number(summary?.gift_count ?? 0))
        setError('')
      }
      if (postResult.error || liveResult.error) {
        setAnalyticsError('Creator analytics are not available on this database yet. The Phase 11 creator analytics migration must be reviewed and applied through the normal release process.')
      } else {
        setPostAnalytics((postResult.data ?? []) as PostDailyAnalytics[])
        setLiveAnalytics((liveResult.data ?? []) as LiveDailyAnalytics[])
      }
      if (publishedResult.error || scheduledResult.error || draftsResult.error) {
        setPublishingError('Publishing counts are unavailable. Open Creator Studio to manage your posts and drafts.')
      } else {
        setPublishingStats({
          published: publishedResult.count ?? 0,
          scheduled: scheduledResult.count ?? 0,
          drafts: draftsResult.count ?? 0,
        })
      }
      setLoading(false)
    }).catch(() => {
      if (cancelled) return
      setAnalyticsError('Creator analytics could not be loaded. Please try again.')
      setPublishingError('Publishing counts could not be loaded. Please try again.')
      setError('Gift activity could not be refreshed. Please try again.')
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [session?.user.id, refreshKey])

  const postTotals = postAnalytics?.reduce((totals, day) => ({
    views: totals.views + Number(day.view_events ?? 0),
    watchSeconds: totals.watchSeconds + Number(day.watch_seconds ?? 0),
    likes: totals.likes + Number(day.likes ?? 0),
    comments: totals.comments + Number(day.comments ?? 0),
    reposts: totals.reposts + Number(day.reposts ?? 0),
    published: totals.published + Number(day.posts_published ?? 0),
  }), { views: 0, watchSeconds: 0, likes: 0, comments: 0, reposts: 0, published: 0 })
  const liveTotals = liveAnalytics?.reduce((totals, day) => ({
    sessions: totals.sessions + Number(day.live_sessions ?? 0),
    viewerSessions: totals.viewerSessions + Number(day.viewer_sessions ?? 0),
    watchSeconds: totals.watchSeconds + Number(day.live_watch_seconds ?? 0),
  }), { sessions: 0, viewerSessions: 0, watchSeconds: 0 })
  const formatHours = (seconds: number) => (Math.max(0, seconds) / 3600).toFixed(1)
  const grossCoins = liveGiftCoins + videoGiftCoins
  const signedIn = Boolean(session)
  const format = (value: number) => Math.max(0, value).toLocaleString()
  const featureStatus = [
    { title: 'Gift activity', detail: 'Recorded LIVE and video gift events', state: 'Available' },
    { title: 'Fan Club', detail: 'Existing membership and creator perks', state: 'Available' },
    { title: 'Paid subscriptions', detail: 'Recurring billing and entitlement settlement', state: 'Not enabled' },
    { title: 'Advertising share', detail: 'Qualified ad events and revenue settlement', state: 'Not enabled' },
    { title: 'Brand partnerships', detail: 'Campaign contracts and settlement workflow', state: 'Not enabled' },
    { title: 'Cash payouts', detail: 'Verified payout onboarding and provider transfers', state: 'Not enabled' },
  ]

  return <div className="page-stack account-center-page creator-centre">
    <section className="panel-card creator-centre-hero">
      <span className="eyebrow">TIKORA CREATOR CENTRE</span>
      <h2>Your creator business, in one place</h2>
      <p className="studio-muted">Manage your content, understand audience support and review which earning programmes are currently available to your account.</p>
      {!signedIn && <p className="account-center-note">Sign in to load your private creator activity.</p>}
      <div className="creator-centre-actions">
        <button className="button button-primary" type="button" onClick={onOpenStudio}>Open Creator Studio</button>
        <button className="button button-outline" type="button" onClick={() => setRefreshKey((value) => value + 1)} disabled={!signedIn || loading}>Refresh activity</button>
      </div>
    </section>

    <section className="panel-card">
      <div className="creator-centre-section-heading"><div><span className="eyebrow">SUPPORT ACTIVITY</span><h2>Gift performance</h2></div><span className="creator-centre-live-indicator">{loading ? 'Updating' : 'Recorded totals'}</span></div>
      <div className="account-center-metrics creator-centre-metrics">
        <div><strong>{format(liveGiftCoins)}</strong><small>LIVE gift coins</small></div>
        <div><strong>{format(videoGiftCoins)}</strong><small>Video gift coins</small></div>
        <div><strong>{format(grossCoins)}</strong><small>Gross gift coins</small></div>
      </div>
      <p className="account-center-note">{format(liveGiftCount)} LIVE gift transactions · {format(videoGiftCount)} video gift events {loading ? '· Refreshing…' : ''}</p>
      {error && <p className="account-center-error" role="alert">{error}</p>}
      <p className="creator-centre-disclaimer">These are gross coin activity totals, not creator cash earnings, a cash conversion, or a withdrawable balance.</p>
    </section>

    <section className="panel-card">
      <span className="eyebrow">PUBLISH & GROW</span><h2>Content workspace</h2>
      <p className="studio-muted">Create, publish and schedule content in the existing Tikora Studio. These counts come from your own posts and drafts; scheduling continues to use Tikora's existing publication workflow.</p>
      {publishingStats
        ? <div className="account-center-metrics creator-centre-metrics">
            <div><strong>{format(publishingStats.published)}</strong><small>Published posts</small></div>
            <div><strong>{format(publishingStats.scheduled)}</strong><small>Scheduled posts</small></div>
            <div><strong>{format(publishingStats.drafts)}</strong><small>Saved drafts</small></div>
          </div>
        : publishingError
          ? <p className="account-center-note" role="status">{publishingError}</p>
          : <p className="account-center-note">{signedIn ? 'Loading your publishing totals…' : 'Sign in to view publishing totals.'}</p>}
      <button className="button button-primary" type="button" onClick={onOpenStudio}>Open Tikora Studio <span>→</span></button>
    </section>

    <section className="panel-card">
      <div className="creator-centre-section-heading"><div><span className="eyebrow">AUDIENCE & PERFORMANCE</span><h2>Content and LIVE analytics</h2></div><span className="creator-centre-live-indicator">Last 30 days</span></div>
      {!signedIn
        ? <p className="account-center-note">Sign in to view private creator analytics.</p>
        : loading && !postAnalytics && !liveAnalytics
          ? <p className="account-center-note">Loading your creator analytics…</p>
          : analyticsError
            ? <p className="account-center-note" role="status">{analyticsError}</p>
            : postTotals && liveTotals
              ? <>
                  <div className="creator-centre-analytics-group"><strong>Published content</strong><div className="account-center-metrics creator-centre-metrics">
                    <div><strong>{format(postTotals.views)}</strong><small>Recorded post views</small></div>
                    <div><strong>{formatHours(postTotals.watchSeconds)}</strong><small>Post watch hours</small></div>
                    <div><strong>{format(postTotals.likes + postTotals.comments + postTotals.reposts)}</strong><small>Likes, comments & reposts</small></div>
                  </div><p className="account-center-note">{format(postTotals.published)} posts published in this period · {format(postTotals.likes)} likes · {format(postTotals.comments)} comments · {format(postTotals.reposts)} reposts</p></div>
                  <div className="creator-centre-analytics-group"><strong>LIVE performance</strong><div className="account-center-metrics creator-centre-metrics">
                    <div><strong>{format(liveTotals.sessions)}</strong><small>LIVE sessions</small></div>
                    <div><strong>{format(liveTotals.viewerSessions)}</strong><small>Viewer sessions</small></div>
                    <div><strong>{formatHours(liveTotals.watchSeconds)}</strong><small>LIVE watch hours</small></div>
                  </div></div>
                  <p className="account-center-note">Viewer sessions count one viewer per LIVE room, not unique people across the full period. These reports do not include demographics, peak concurrent viewers or cash earnings.</p>
                </>
              : <p className="account-center-note">No creator analytics are available for this reporting period.</p>}
    </section>

    <section className="panel-card">
      <span className="eyebrow">MEMBERSHIPS & COMMUNITY</span><h2>Fan Club</h2>
      <p className="studio-muted">Manage existing Fan Club memberships, creator-defined level perks, exclusive posts and member chat. These features are not represented as paid recurring subscriptions.</p>
      <button className="button button-primary" type="button" onClick={onOpenFanClub}>Manage Fan Club & perks <span>→</span></button>
    </section>

    <section className="panel-card">
      <span className="eyebrow">PROGRAMME AVAILABILITY</span><h2>Monetisation programmes</h2>
      <div className="creator-centre-programmes">
        {featureStatus.map((item) => <div className="creator-centre-programme" key={item.title}>
          <div><strong>{item.title}</strong><small>{item.detail}</small></div>
          <span className={item.state === 'Available' ? 'creator-centre-state is-available' : 'creator-centre-state'}>{item.state}</span>
        </div>)}
      </div>
      <p className="account-center-note">Programme availability is not an eligibility approval. Monetisation applications and commercial terms must be configured and reviewed before activation.</p>
    </section>

    <section className="panel-card">
      <span className="eyebrow">FINANCIAL SAFEGUARDS</span><h2>Creator cash earnings & payouts</h2>
      <p className="account-center-note">Creator revenue share, cash-denominated earnings, recurring subscription billing, advertising settlement, tax handling, refunds, disputes and payout transfers are not configured. No withdrawable cash balance is currently presented.</p>
      <div className="account-center-status-grid">
        <span><strong>Gift tracking</strong><small>Recorded coin activity</small></span>
        <span><strong>Cash earnings</strong><small>Not enabled</small></span>
        <span><strong>Payout transfers</strong><small>Not enabled</small></span>
      </div>
    </section>
  </div>
}
