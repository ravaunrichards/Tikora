import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './account-center.css'
import { TikoraIcon3D } from './TikoraIcon3D'

type BaseProps = { session: Session | null; onNotify: (message: string) => void }

type SavedAccountHint = { email: string; displayName: string; savedAt: number }
const SAVED_ACCOUNT_HINTS_KEY = 'tikora.savedAccountHints.v1'

function readSavedAccountHints(): SavedAccountHint[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SAVED_ACCOUNT_HINTS_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is SavedAccountHint =>
      Boolean(item) && typeof item.email === 'string' && item.email.includes('@') &&
      typeof item.displayName === 'string' && typeof item.savedAt === 'number',
    ).slice(0, 5)
  } catch {
    return []
  }
}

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
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setSavedContactId(null)
    setSavedContactUsername('')
    if (!session || !supabase) { setLoading(false); return }
    setLoading(true)
    void supabase.from('account_legacy_contacts').select('legacy_contact_user_id,instructions').eq('user_id', session.user.id).maybeSingle()
      .then(async ({ data, error: loadError }) => {
        if (cancelled) return
        if (loadError) { setError('Account Legacy is not available yet. Apply Tikora migration 025.'); setLoading(false); return }
        if (data) {
          setSavedContactId(data.legacy_contact_user_id)
          setInstructions(data.instructions ?? '')
          if (data.legacy_contact_user_id) {
            const { data: profile } = await supabase!.from('profiles').select('username').eq('id', data.legacy_contact_user_id).maybeSingle()
            if (!cancelled) setSavedContactUsername(profile?.username ?? '')
          } else if (!cancelled) {
            setSavedContactUsername('')
          }
        }
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [session?.user.id])

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !supabase || saving) return
    setSaving(true)
    setError('')
    try {
      const { data, error: saveError } = await supabase.rpc('set_tikora_account_legacy_contact', {
        p_contact_username: contactUsername.trim(),
        p_instructions: instructions.trim(),
      })
      if (saveError) throw saveError
      if (!data) throw new Error('Tikora did not confirm the legacy contact update.')
      if (!contactUsername.trim()) {
        setSavedContactId(null)
        setSavedContactUsername('')
      } else {
        setSavedContactUsername(contactUsername.trim().replace(/^@/, ''))
        setSavedContactId('saved')
      }
      onNotify(contactUsername.trim() ? 'Legacy contact saved.' : 'Legacy contact cleared.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Legacy contact could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return <div className="page-stack account-center-page">
    <section className="panel-card">
      <span className="eyebrow">ACCOUNT CONTINUITY</span><h2>Account Legacy</h2>
      <p className="studio-muted">Nominate another Tikora username as a contact for a future account-legacy review.</p>
      {!session ? <p className="account-center-note">Sign in to manage your legacy contact.</p> : loading ? <p className="account-center-note">Loading legacy settings…</p> : <>
        <p className="account-center-note">{savedContactId ? 'Saved contact: @' + savedContactUsername : 'No legacy contact is currently nominated.'}</p>
        <form className="account-center-form" onSubmit={save}>
          <label className="field-label" htmlFor="tikora-legacy-contact">Trusted Tikora username</label>
          <input id="tikora-legacy-contact" className="text-field" maxLength={24} value={contactUsername} onChange={(event) => setContactUsername(event.target.value.replace(/^@/, '').replace(/[^a-zA-Z0-9_.]/g, ''))} placeholder="username (leave blank to clear)" />
          <label className="field-label" htmlFor="tikora-legacy-instructions">Instructions (optional)</label>
          <textarea id="tikora-legacy-instructions" className="text-area" rows={3} maxLength={1000} value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Add non-sensitive instructions for the review team." />
          <button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save legacy contact'}</button>
        </form>
      </>}
      {error && <p className="account-center-error" role="alert">{error}</p>}
      <p className="account-center-note">This nomination does not grant account access, transfer ownership, authorize withdrawals or automatically memorialize/deactivate an account. Any future action requires a separate identity and legal review by Tikora. Do not put passwords, financial details or private documents here.</p>
    </section>
  </div>
}

export function AccountSecurityCenter({ session, profileUsername, profileEmail, onNotify, onSwitchAccount, onSignedOut }: BaseProps & {
  profileUsername: string
  profileEmail: string
  onSwitchAccount: (email?: string) => void
  onSignedOut: () => void
}) {
  const [status, setStatus] = useState<'active' | 'deactivated'>('active')
  const [savedAccountHints, setSavedAccountHints] = useState<SavedAccountHint[]>([])
  const [rememberCurrentAccount, setRememberCurrentAccount] = useState(false)

  useEffect(() => {
    setSavedAccountHints(readSavedAccountHints())
  }, [session?.user.id])

  function saveCurrentAccountHint() {
    const email = profileEmail.trim()
    if (!email || !email.includes('@')) return
    const next = [
      { email, displayName: String(session?.user.user_metadata?.display_name ?? profileUsername ?? email), savedAt: Date.now() },
      ...savedAccountHints.filter((item) => item.email.toLowerCase() !== email.toLowerCase()),
    ].slice(0, 5)
    try {
      localStorage.setItem(SAVED_ACCOUNT_HINTS_KEY, JSON.stringify(next))
      setSavedAccountHints(next)
      setRememberCurrentAccount(false)
      onNotify('This account sign-in hint was saved on this device. No password or session token was stored.')
    } catch {
      onNotify('Tikora could not save this account hint in this browser.')
    }
  }

  function removeSavedAccountHint(email: string) {
    const next = savedAccountHints.filter((item) => item.email.toLowerCase() !== email.toLowerCase())
    try {
      localStorage.setItem(SAVED_ACCOUNT_HINTS_KEY, JSON.stringify(next))
      setSavedAccountHints(next)
    } catch {
      onNotify('Tikora could not update saved account hints in this browser.')
    }
  }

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
      <span className="eyebrow">ACCOUNT ACCESS</span><h2>Switch account</h2>
      <p className="studio-muted">Sign out of this account, then sign in to another Tikora account. Switching accounts does not merge their profiles, wallets or content.</p>
      <button type="button" className="button button-outline" disabled={!session || busy} onClick={() => onSwitchAccount()}>Sign in to another account</button>
      <div className="account-center-saved-accounts">
        <label className="account-center-note">
          <input type="checkbox" checked={rememberCurrentAccount} onChange={(event) => setRememberCurrentAccount(event.target.checked)} disabled={!session || !profileEmail} />
          Remember this account on this device
        </label>
        {rememberCurrentAccount && <button type="button" className="button button-outline" disabled={!session || busy || !profileEmail} onClick={saveCurrentAccountHint}>Save sign-in hint</button>}
        <p className="account-center-note">Saved accounts store only the email address and display name on this device. Passwords, access tokens and wallet data are never saved here. You must authenticate again when switching.</p>
        {savedAccountHints.length > 0 && <div className="account-center-status-grid" aria-label="Saved account sign-in hints">
          {savedAccountHints.map((item) => <div key={item.email}>
            <strong>{item.displayName || item.email}</strong><small>{item.email}</small>
            <button type="button" className="button button-outline" disabled={busy} onClick={() => onSwitchAccount(item.email)}>Switch to this account</button>
            <button type="button" className="button button-outline" disabled={busy} onClick={() => removeSavedAccountHint(item.email)}>Remove saved hint</button>
          </div>)}
        </div>}
      </div>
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

export function MonetizationCenter({ session, liveGiftCoins, liveGiftCount, onOpenFanClub }: BaseProps & {
  liveGiftCoins: number
  liveGiftCount: number
  onOpenFanClub: () => void
}) {
  const [videoGiftCoins, setVideoGiftCoins] = useState(0)
  const [videoGiftCount, setVideoGiftCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setVideoGiftCoins(0)
    setVideoGiftCount(0)
    if (!session || !supabase) return
    setLoading(true)
    void supabase.rpc('get_tikora_video_gift_summary')
      .then(({ data, error: loadError }) => {
        if (cancelled) return
        if (loadError) setError('Video gift reporting is unavailable until migration 025 is applied.')
        else {
          const summary = (Array.isArray(data) ? data[0] : data) as { gross_gift_coins?: number; gift_count?: number } | null
          setVideoGiftCoins(Number(summary?.gross_gift_coins ?? 0))
          setVideoGiftCount(Number(summary?.gift_count ?? 0))
          setError('')
        }
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [session?.user.id])

  const grossCoins = liveGiftCoins + videoGiftCoins
  return <div className="page-stack account-center-page">
    <section className="panel-card">
      <span className="eyebrow">CREATOR BUSINESS</span><h2>Monetization</h2>
      <p className="studio-muted">Review recorded gift support and the features connected to your creator account.</p>
      <div className="account-center-metrics">
        <div><strong>{liveGiftCoins.toLocaleString()}</strong><small>LIVE gift coins</small></div>
        <div><strong>{videoGiftCoins.toLocaleString()}</strong><small>Video gift coins</small></div>
        <div><strong>{grossCoins.toLocaleString()}</strong><small>Total gross gift coins</small></div>
      </div>
      <p className="account-center-note">{liveGiftCount.toLocaleString()} LIVE gift transactions · {videoGiftCount.toLocaleString()} video gifts received {loading ? '· Refreshing…' : ''}</p>
      {error && <p className="account-center-error">{error}</p>}
    </section>
    <section className="panel-card">
      <span className="eyebrow">SUBSCRIPTIONS & PERKS</span><h2>Fan Club</h2>
      <p className="studio-muted">Tikora's current Fan Club supports memberships, creator-defined level perks, exclusive posts and member chat. These are not paid recurring subscriptions.</p>
      <button className="button button-primary" type="button" onClick={onOpenFanClub}>Manage Fan Club & perks <span>→</span></button>
    </section>
    <section className="panel-card">
      <span className="eyebrow">PAYOUT STATUS</span><h2>Creator cash earnings</h2>
      <p className="account-center-note">Gross gift coins are activity records, not cash, stored value or a withdrawable balance. Creator revenue share, conversion rates, subscription billing, tax handling, refunds, disputes and payout settlement have not been configured.</p>
      <div className="account-center-status-grid">
        <span><strong>Gift tracking</strong><small>Recorded in Tikora</small></span>
        <span><strong>Paid subscriptions</strong><small>Not enabled</small></span>
        <span><strong>Cash payouts</strong><small>Not enabled</small></span>
      </div>
    </section>
  </div>
}
