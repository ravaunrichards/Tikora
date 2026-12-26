import { useEffect, useState } from 'react'
import {
  activateTikoraAccount,
  listTikoraAccounts,
  removeTikoraAccountFromDevice,
  renameTikoraAccount,
  signOutTikoraAccount,
  type ManagedTikoraAccount,
} from './lib/supabase'

type Props = { onAddAccount: (email?: string) => void; onNotify: (message: string) => void }

export default function AccountSwitcherPanel({ onAddAccount, onNotify }: Props) {
  const [accounts, setAccounts] = useState<ManagedTikoraAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [removingId, setRemovingId] = useState('')
  const [renamingId, setRenamingId] = useState('')
  const [labelDraft, setLabelDraft] = useState('')
  const [error, setError] = useState('')

  async function refreshAccounts() {
    try {
      const next = await listTikoraAccounts()
      setAccounts(next)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Saved accounts could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refreshAccounts()
    const refresh = () => { void refreshAccounts() }
    window.addEventListener('tikora:account-registry-changed', refresh)
    return () => window.removeEventListener('tikora:account-registry-changed', refresh)
  }, [])

  async function switchTo(account: ManagedTikoraAccount) {
    if (!account.signedIn || account.active || busyId) return
    setBusyId(account.userId)
    try {
      try { window.sessionStorage.setItem('tikora:post-switch-screen', 'settings') } catch { /* Switching remains available without route memory. */ }
      await activateTikoraAccount(account.userId)
      onNotify('Switched to ' + (account.label || account.email) + '. Your other accounts remain signed in.')
    } catch (switchError) {
      onNotify(switchError instanceof Error ? switchError.message : 'Tikora could not switch to that account.')
      setBusyId('')
    }
  }

  async function signOutAccount(account: ManagedTikoraAccount) {
    if (!account.signedIn || busyId) return
    setBusyId(account.userId)
    try {
      await signOutTikoraAccount(account.userId)
      onNotify('That account has been signed out on this device. Other saved accounts remain signed in.')
      if (!account.active) await refreshAccounts()
    } catch (signOutError) {
      onNotify(signOutError instanceof Error ? signOutError.message : 'This account could not be signed out.')
      setBusyId('')
    }
  }

  async function removeFromDevice(account: ManagedTikoraAccount) {
    if (busyId) return
    setBusyId(account.userId)
    try {
      await removeTikoraAccountFromDevice(account.userId)
      setAccounts((current) => current.filter((item) => item.userId !== account.userId))
      setRemovingId('')
      onNotify('Account removed from this device. The Tikora account itself has not been deleted.')
    } catch (removeError) {
      onNotify(removeError instanceof Error ? removeError.message : 'This account could not be removed from the device.')
    } finally {
      setBusyId('')
    }
  }

  async function saveLabel(account: ManagedTikoraAccount) {
    try {
      await renameTikoraAccount(account.userId, labelDraft)
      setRenamingId('')
      await refreshAccounts()
      onNotify('Account label updated.')
    } catch (renameError) {
      onNotify(renameError instanceof Error ? renameError.message : 'Account label could not be saved.')
    }
  }

  return (
    <section className="panel-card account-switcher-panel" aria-labelledby="tikora-account-switcher-title">
      <div className="section-heading-row compact">
        <div><div className="eyebrow">MULTI-ACCOUNT MANAGEMENT</div><h2 id="tikora-account-switcher-title">Your accounts</h2></div>
        <span className="period-chip">Independent sessions</span>
      </div>
      <p className="studio-muted">Keep multiple Tikora accounts signed in on this device and move between them without signing out of the others.</p>
      {loading ? <p className="account-center-note" role="status">Loading saved accounts…</p> : null}
      {error ? <p className="account-center-error" role="alert">{error}</p> : null}
      {!loading && accounts.length === 0 ? <div className="account-switcher-empty">No saved accounts yet. Add another account to start your multi-account switcher.</div> : null}
      <div className="account-switcher-list">
        {accounts.map((account) => (
          <article className={`account-switcher-row${account.active ? ' is-active' : ''}`} key={account.userId}>
            <div className="account-switcher-avatar">
              {account.avatarUrl ? <img src={account.avatarUrl} alt="" /> : <span>{(account.displayName || account.email || 'T').slice(0, 1).toUpperCase()}</span>}
            </div>
            <div className="account-switcher-identity">
              <strong>{account.label || account.displayName || account.email || 'Tikora account'}</strong>
              <small>{account.email || account.username || 'Email not available'}</small>
              <span>{account.signedIn ? (account.active ? 'Currently active' : 'Signed in on this device') : 'Sign-in required'}</span>
            </div>
            <div className="account-switcher-actions">
              {account.active
                ? <span className="account-switcher-current">Active</span>
                : account.signedIn
                  ? <button type="button" className="button button-primary" disabled={Boolean(busyId)} onClick={() => void switchTo(account)}>{busyId === account.userId ? 'Switching…' : 'Switch'}</button>
                  : <button type="button" className="button button-outline" disabled={Boolean(busyId)} onClick={() => { setLabelDraft(account.email); onAddAccount(account.email) }}>Sign in</button>}
              {account.signedIn ? <button type="button" className="account-switcher-text-action" disabled={Boolean(busyId)} onClick={() => void signOutAccount(account)}>Sign out</button> : null}
              <button type="button" className="account-switcher-text-action" onClick={() => { setRenamingId(account.userId); setLabelDraft(account.label || account.displayName) }}>Rename</button>
              {removingId === account.userId
                ? <div className="account-switcher-confirm">
                    <small>Remove this saved session from this device only?</small>
                    <button type="button" className="account-switcher-text-action danger" disabled={Boolean(busyId)} onClick={() => void removeFromDevice(account)}>Confirm removal</button>
                    <button type="button" className="account-switcher-text-action" onClick={() => setRemovingId('')}>Cancel</button>
                  </div>
                : <button type="button" className="account-switcher-text-action danger" onClick={() => setRemovingId(account.userId)}>Remove</button>}
            </div>
            {renamingId === account.userId ? (
              <form className="account-switcher-rename" onSubmit={(event) => { event.preventDefault(); void saveLabel(account) }}>
                <label htmlFor={`account-label-${account.userId}`}>Account label</label>
                <input id={`account-label-${account.userId}`} className="text-field" maxLength={40} value={labelDraft} onChange={(event) => setLabelDraft(event.target.value)} />
                <button type="submit" className="button button-outline">Save label</button>
                <button type="button" className="account-switcher-text-action" onClick={() => setRenamingId('')}>Cancel</button>
              </form>
            ) : null}
          </article>
        ))}
      </div>
      <button type="button" className="button button-outline full-button account-switcher-add" onClick={() => onAddAccount()}>＋ Add another account</button>
      <p className="account-center-note">Removing an account here only clears its saved sign-in from this device. Permanent account deletion is a separate action in Account Security.</p>
    </section>
  )
}
