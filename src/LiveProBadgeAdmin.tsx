import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import './live-pro-badge-admin.css'

type LiveProAccount = {
  user_id: string
  email: string | null
  display_name: string | null
  username: string | null
  created_at: string
  has_live_pro: boolean
}

export default function LiveProBadgeAdmin() {
  const [accounts, setAccounts] = useState<LiveProAccount[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyUser, setBusyUser] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async (term: string) => {
    if (!supabase) {
      setError('Tikora database connection is unavailable.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    const { data, error: queryError } = await supabase.rpc('admin_list_live_pro_accounts', {
      p_search: term.trim() || undefined,
    })
    if (queryError) {
      setError(queryError.message)
      setAccounts([])
    } else {
      setAccounts(data ?? [])
    }
    setLoading(false)
  }, [])

  useEffect(() => { void load('') }, [load])

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await load(search)
  }

  async function changeBadge(account: LiveProAccount) {
    if (!supabase || busyUser) return
    const granting = !account.has_live_pro
    const reason = window.prompt(
      granting
        ? 'Reason for granting the Live Pro badge (optional):'
        : 'Reason for removing the Live Pro badge (optional):',
    )
    if (reason === null) return
    setBusyUser(account.user_id)
    setError('')
    setNotice('')
    try {
      const auditReason = typeof reason === 'string' ? reason.trim() : ''
      const { data, error: actionError } = await supabase.rpc('admin_set_live_pro_badge', {
        p_user_id: account.user_id,
        p_grant: granting,
        ...(auditReason ? { p_reason: auditReason } : {}),
      })
      if (actionError) throw actionError
      if (data !== true) throw new Error('Tikora did not confirm the badge change.')
      setNotice(granting
        ? `Live Pro badge granted to @${account.username || account.display_name || 'user'}.`
        : `Live Pro badge removed from @${account.username || account.display_name || 'user'}.`)
      await load(search)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The Live Pro badge could not be updated.')
    } finally {
      setBusyUser(null)
    }
  }

  return <div className="admin-content live-pro-admin">
    <div className="admin-section-title">
      <div><h2>Live Pro badge management</h2><p>Grant or remove the Live Pro badge on Tikora accounts. Every successful change is recorded in the administrative audit log.</p></div>
    </div>
    <form className="admin-search" onSubmit={submitSearch}>
      <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search username, display name or email" aria-label="Search Tikora accounts" />
      <button type="submit" disabled={loading}>Search users</button>
    </form>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Account</th><th>Email</th><th>Joined</th><th>Live Pro status</th><th>Action</th></tr></thead>
        <tbody>
          {accounts.map(account => <tr key={account.user_id}>
            <td><strong>{account.display_name || account.username || 'Tikora user'}</strong><small>@{account.username || '—'}</small></td>
            <td>{account.email || '—'}</td>
            <td>{new Date(account.created_at).toLocaleDateString()}</td>
            <td><span className={account.has_live_pro ? 'live-pro-status active' : 'live-pro-status'}>{account.has_live_pro ? 'Live Pro active' : 'Not assigned'}</span></td>
            <td><button type="button" className={account.has_live_pro ? 'live-pro-remove' : 'live-pro-grant'} disabled={loading || busyUser !== null} onClick={() => void changeBadge(account)}>{busyUser === account.user_id ? 'Saving…' : account.has_live_pro ? 'Remove badge' : 'Grant Live Pro'}</button></td>
          </tr>)}
          {!loading && accounts.length === 0 && <tr><td colSpan={5}>No matching Tikora accounts found.</td></tr>}
          {loading && <tr><td colSpan={5}>Loading Tikora accounts…</td></tr>}
        </tbody>
      </table>
    </div>
    <p className="admin-footnote">The badge is stored as a Tikora account badge, not as a payment or subscription entitlement. Badge changes do not modify wallet coins or billing records.</p>
  </div>
}
