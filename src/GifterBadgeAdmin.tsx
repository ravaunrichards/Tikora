import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { gifterLevelBadgeAsset, gifterLevelBadgeFallback, gifterLevelDisplayName } from './data'
import { supabase } from './lib/supabase'
import './gifter-badge-admin.css'

type GifterAccount = {
  user_id: string
  email: string | null
  display_name: string | null
  username: string | null
  created_at: string
  xp: number
  current_level: number
  enrolled: boolean
  badge_levels: number[]
}

const levelOptions = Array.from({ length: 51 }, (_, level) => level)

export default function GifterBadgeAdmin() {
  const [accounts, setAccounts] = useState<GifterAccount[]>([])
  const [search, setSearch] = useState('')
  const [selectedLevels, setSelectedLevels] = useState<Record<string, string>>({})
  const [reasons, setReasons] = useState<Record<string, string>>({})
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
    const { data, error: queryError } = await supabase.rpc('admin_list_gifter_accounts', {
      p_search: term.trim() || undefined,
    })
    if (queryError) {
      setError(queryError.message)
      setAccounts([])
    } else {
      setAccounts((data ?? []) as GifterAccount[])
    }
    setLoading(false)
  }, [])

  useEffect(() => { void load('') }, [load])

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await load(search)
  }

  async function perform(account: GifterAccount, action: 'set_level' | 'reset_progress' | 'remove_badge' | 'remove_all_badges', level?: number) {
    if (!supabase || busyUser) return
    const reason = reasons[account.user_id]?.trim() ?? ''
    if (!reason) {
      setError('Enter an administrative reason before changing a gifter badge.')
      return
    }
    const actionLabel = action === 'set_level'
      ? (level === 0 ? 'reset this user to Level 0' : 'set this user to Gifter Level ' + level)
      : action === 'reset_progress' ? 'reset all gifter progress and badges'
        : action === 'remove_badge' ? 'revoke Gifter Level ' + level
          : 'revoke every currently earned gifter badge'
    if (!window.confirm('Are you sure you want to ' + actionLabel + '? This will not change gift history, wallet coins or payments.')) return

    setBusyUser(account.user_id)
    setError('')
    setNotice('')
    try {
      const { data, error: actionError } = await supabase.rpc('admin_manage_gifter_badges', {
        p_user_id: account.user_id,
        p_action: action,
        ...(level === undefined ? {} : { p_level: level }),
        p_reason: reason,
      })
      if (actionError) throw actionError
      if (data !== true) throw new Error('Tikora did not confirm the gifter badge change.')
      setNotice('Gifter badge management updated for @' + (account.username || account.display_name || 'user') + '.')
      await load(search)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The gifter badge change failed.')
    } finally {
      setBusyUser(null)
    }
  }

  return <div className="admin-content gifter-badge-admin">
    <div className="admin-section-title">
      <div><h2>Gifter badge management</h2><p>Search accounts, assign any Gifter Level from 0–50, reset progression, or revoke individual and all earned badges. Every change requires a reason and is recorded in the admin audit log.</p></div>
    </div>
    <form className="admin-search" onSubmit={submitSearch}>
      <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search username, display name or email" aria-label="Search gifter accounts" />
      <button type="submit" disabled={loading}>Search users</button>
    </form>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>Account</th><th>Current level</th><th>Gifter XP / coins</th><th>Program</th><th>Earned badges</th><th>Set level</th><th>Actions</th></tr></thead>
        <tbody>
          {accounts.map(account => {
            const busy = busyUser === account.user_id
            const level = Number(selectedLevels[account.user_id] ?? account.current_level)
            return <tr key={account.user_id}>
              <td><strong>{account.display_name || account.username || 'Tikora user'}</strong><small>@{account.username || '—'}</small><small>{account.email || '—'}</small></td>
              <td><span className="gifter-level-pill">Level {account.current_level}</span></td>
              <td>{Number(account.xp).toLocaleString()}</td>
              <td>{account.enrolled ? 'Enrolled' : 'Opted out'}</td>
              <td><div className="gifter-badge-list">
                {account.badge_levels.length ? account.badge_levels.map(badgeLevel => <span className="gifter-badge-chip" key={badgeLevel} title={'Gifter Level ' + badgeLevel + ' · ' + gifterLevelDisplayName(badgeLevel)}><img className="gifter-badge-chip-art" src={gifterLevelBadgeAsset(badgeLevel)} alt="" loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = gifterLevelBadgeFallback(badgeLevel) }} /><span>Lv {badgeLevel} · {gifterLevelDisplayName(badgeLevel)}</span><button type="button" title={'Revoke level ' + badgeLevel} aria-label={'Revoke gifter badge level ' + badgeLevel} disabled={busy || busyUser !== null} onClick={() => void perform(account, 'remove_badge', badgeLevel)}>×</button></span>) : <span className="admin-footnote">No earned badges</span>}
              </div></td>
              <td><div className="gifter-level-control"><select aria-label={'Set gifter level for ' + (account.username || account.user_id)} value={String(level)} onChange={event => setSelectedLevels(current => ({ ...current, [account.user_id]: event.target.value }))}>{levelOptions.map(option => <option key={option} value={option}>{option === 0 ? 'Level 0 — Reset' : 'Level ' + option}</option>)}</select><button type="button" disabled={busyUser !== null} onClick={() => void perform(account, 'set_level', level)}>Apply</button></div></td>
              <td><div className="gifter-admin-actions"><input aria-label={'Administrative reason for ' + (account.username || account.user_id)} value={reasons[account.user_id] ?? ''} onChange={event => setReasons(current => ({ ...current, [account.user_id]: event.target.value }))} placeholder="Reason (required)" maxLength={500} /><button type="button" className="gifter-reset" disabled={busyUser !== null} onClick={() => void perform(account, 'reset_progress')}>Reset progress</button><button type="button" className="gifter-remove-all" disabled={busyUser !== null} onClick={() => void perform(account, 'remove_all_badges')}>Remove all badges</button></div></td>
            </tr>
          })}
          {!loading && accounts.length === 0 && <tr><td colSpan={7}>No matching Tikora accounts found.</td></tr>}
          {loading && <tr><td colSpan={7}>Loading gifter accounts…</td></tr>}
        </tbody>
      </table>
    </div>
    <p className="admin-footnote">Gifter level changes update the existing progression XP and badge records. Revoked individual badges stay revoked during future gift progression until an administrator grants that level again. These controls never debit or credit wallets, edit gift events, alter creator earnings, or modify payment records.</p>
  </div>
}
