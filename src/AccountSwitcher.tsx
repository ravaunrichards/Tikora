import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSavedTikoraAccounts, removeSavedTikoraAccount, type SavedTikoraAccount } from './lib/account-session-vault'
import './account-switcher.css'

type Props = {
  session: Session | null
  onSwitch: (userId: string) => void
  onAddAccount: () => void
  onNotify: (message: string) => void
}

function accountLabel(account: SavedTikoraAccount): string {
  const user = account.session.user
  const metadata = user.user_metadata ?? {}
  return String(metadata.display_name || metadata.full_name || metadata.username || user.email || 'Tikora account')
}

function accountHandle(account: SavedTikoraAccount): string {
  const username = account.session.user.user_metadata?.username
  return username ? '@' + String(username).replace(/^@/, '') : account.session.user.email ?? 'Signed-in account'
}

export default function AccountSwitcher({ session, onSwitch, onAddAccount, onNotify }: Props) {
  const [accounts, setAccounts] = useState<SavedTikoraAccount[]>([])
  const [removingId, setRemovingId] = useState<string | null>(null)

  useEffect(() => {
    setAccounts(getSavedTikoraAccounts())
  }, [session?.user.id])

  function removeFromDevice(userId: string) {
    if (userId === session?.user.id) {
      onNotify('Switch to another account before removing this account from the device.')
      return
    }
    removeSavedTikoraAccount(userId)
    setAccounts(getSavedTikoraAccounts())
    setRemovingId(null)
    onNotify('Account removed from this device. The Tikora account itself has not been deleted.')
  }

  return <section className="panel-card tikora-account-switcher">
    <div className="tikora-account-switcher-heading">
      <div><span className="eyebrow">MULTI-ACCOUNT</span><h2>Your Tikora accounts</h2></div>
      <span className="tikora-account-count">{accounts.length} saved</span>
    </div>
    <p className="studio-muted">Keep accounts signed in on this device and move between them without signing out. Each account keeps its own profile, permissions and activity.</p>
    <div className="tikora-account-list">
      {accounts.map((account) => {
        const userId = account.session.user.id
        const active = userId === session?.user.id
        const avatar = account.session.user.user_metadata?.avatar_url
        return <div className={'tikora-account-row' + (active ? ' is-active' : '')} key={userId}>
          <div className="tikora-account-avatar">
            {avatar ? <img src={String(avatar)} alt="" /> : <span>{accountLabel(account).slice(0, 1).toUpperCase()}</span>}
          </div>
          <div className="tikora-account-identity">
            <strong>{accountLabel(account)}</strong>
            <small>{accountHandle(account)}</small>
            {active && <span className="tikora-account-active">Currently active</span>}
          </div>
          <div className="tikora-account-actions">
            {active
              ? <span className="tikora-account-current">Active</span>
              : <button type="button" className="button button-outline" onClick={() => onSwitch(userId)}>Switch</button>}
            {!active && <button type="button" className="tikora-account-remove" aria-label={'Remove ' + accountLabel(account) + ' from this device'} onClick={() => setRemovingId(userId)}>Remove</button>}
          </div>
          {removingId === userId && <div className="tikora-account-confirm" role="group" aria-label="Confirm remove account">
            <span>Remove from this device only? This will not delete the Tikora account.</span>
            <button type="button" className="button button-danger" onClick={() => removeFromDevice(userId)}>Remove account</button>
            <button type="button" className="button button-soft" onClick={() => setRemovingId(null)}>Cancel</button>
          </div>}
        </div>
      })}
      {accounts.length === 0 && <p className="account-center-note">Your signed-in account will appear here. Add another account to start using multi-account switching.</p>}
    </div>
    <button type="button" className="button button-primary tikora-add-account" onClick={onAddAccount}>＋ Add another account</button>
    <p className="tikora-account-security-note">Saved sessions are kept in this device's browser storage, using the same local session-storage security boundary as the existing Tikora sign-in. Removing an account here only removes its saved switching entry; it does not revoke sessions on other devices.</p>
  </section>
}
