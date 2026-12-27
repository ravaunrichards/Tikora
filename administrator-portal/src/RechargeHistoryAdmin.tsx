import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import './recharge-history.css'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined
const db = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null

type RechargeRow = {
  id: string; user_id: string; display_name: string | null; username: string | null
  amount: number; currency_code: string; coins: number; status: string; provider: string
  provider_order_id: string | null; provider_capture_id: string | null; created_at: string
  credited_at: string | null; archived_at: string | null; archive_reason: string | null
}

export default function RechargeHistoryAdmin() {
  const [rows, setRows] = useState<RechargeRow[]>([])
  const [userId, setUserId] = useState('')
  const [search, setSearch] = useState('')
  const [includeArchived, setIncludeArchived] = useState(true)
  const [hideOwnHistory, setHideOwnHistory] = useState(false)
  const [currentUserId, setCurrentUserId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [counts, setCounts] = useState({ archived: 0, protected: 0 })

  const load = useCallback(async () => {
    if (!db) { setError('Supabase client is not configured.'); return }
    setBusy(true); setError('')
    try {
      const { data: auth } = await db.auth.getUser()
      const uid = auth.user?.id || ''
      setCurrentUserId(uid)
      if (uid) {
        const pref = await db.from('wallet_payment_history_preferences')
          .select('hide_payment_history').eq('user_id', uid).maybeSingle()
        if (pref.error) throw pref.error
        setHideOwnHistory(Boolean(pref.data?.hide_payment_history))
      }
      const result = await db.rpc('admin_list_recharge_history', {
        p_user_id: userId.trim() || null, p_include_archived: includeArchived, p_limit: 500,
      })
      if (result.error) throw result.error
      setRows((result.data || []) as RechargeRow[])
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load recharge history.') }
    finally { setBusy(false) }
  }, [userId, includeArchived])

  useEffect(() => { void load() }, [load])

  const filtered = useMemo(() => rows.filter(row => [
    row.display_name || '', row.username || '', row.user_id, row.id,
    row.provider_order_id || '', row.provider_capture_id || '', row.status, row.provider,
  ].join(' ').toLowerCase().includes(search.toLowerCase())), [rows, search])

  async function archive(scopeUserId: string | null) {
    if (!db) return
    const scopeText = scopeUserId ? 'this user’s' : 'all users’'
    if (!window.confirm('Archive failed/cancelled recharge attempts and created attempts older than 24 hours for ' + scopeText + ' accounts? Successful and recent pending payments will be protected.')) return
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await db.rpc('admin_archive_recharge_history', {
        p_user_id: scopeUserId, p_archive_stale_created: true,
      })
      if (result.error) throw result.error
      const summary = Array.isArray(result.data) ? result.data[0] : result.data
      setCounts({ archived: Number(summary?.archived_count || 0), protected: Number(summary?.protected_active_count || 0) })
      setNotice('Archive completed. ' + Number(summary?.archived_count || 0) + ' record(s) archived; ' + Number(summary?.protected_active_count || 0) + ' successful or active records protected.')
      await load()
    } catch (e) { setError(e instanceof Error ? e.message : 'Archive operation failed.') }
    finally { setBusy(false) }
  }

  async function setVisibility(targetUserId: string, hidden: boolean) {
    if (!db) return
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await db.rpc('set_wallet_payment_history_visibility', {
        p_user_id: targetUserId, p_hidden: hidden,
      })
      if (result.error) throw result.error
      if (targetUserId === currentUserId) setHideOwnHistory(hidden)
      setNotice('Payment-history visibility updated.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Visibility update failed.') }
    finally { setBusy(false) }
  }

  return <div className="recharge-admin">
    <section className="panel">
      <div className="section-head"><div><div className="eyebrow">WALLET OPERATIONS</div><h2>Recharge history management</h2><p>Archive unsuccessful recharge attempts without deleting financial records or changing wallet balances.</p></div><span className="tag">Super Admin</span></div>
      {error && <div className="alert error" role="alert">{error}</div>}
      {notice && <div className="alert success" role="status">{notice}</div>}
      <div className="recharge-actions">
        <button disabled={busy} onClick={() => void archive(null)}>Archive eligible history · All users</button>
        <button className="mini" disabled={busy || !userId.trim()} onClick={() => void archive(userId.trim())}>Archive selected user</button>
        <button className="mini" disabled={busy} onClick={() => void load()}>{busy ? 'Working…' : 'Refresh history'}</button>
      </div>
      <div className="recharge-safety"><b>Automatic protection rules</b><span>Completed / successful payments are never archived.</span><span>Created payments younger than 24 hours remain active and visible.</span><span>Wallet balances, credits, provider IDs and PayPal configuration are not modified.</span><span>Archive actions are recorded in the wallet financial audit ledger.</span></div>
      <div className="recharge-filters">
        <label>Filter by user ID (leave blank for all users)<input value={userId} onChange={e => setUserId(e.target.value)} placeholder="Paste a TIKORA user ID"/></label>
        <label>Search history<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, username, order or transaction ID"/></label>
        <label className="recharge-check"><input type="checkbox" checked={includeArchived} onChange={e => setIncludeArchived(e.target.checked)}/> Include archived records</label>
      </div>
      <div className="recharge-counts"><span>{filtered.length} records shown</span><span>{filtered.filter(r => r.archived_at).length} archived</span><span>{filtered.filter(r => r.status === 'completed').length} completed protected</span></div>
      <div className="recharge-table-wrap"><table><thead><tr><th>User</th><th>Recharge</th><th>Status</th><th>Provider</th><th>Created</th><th>Archive</th><th>Visibility</th></tr></thead><tbody>
        {filtered.map(row => <tr key={row.id}>
          <td><b>{row.display_name || row.username || 'TIKORA user'}</b><small>@{row.username || '—'}</small><small className="recharge-id">{row.user_id}</small></td>
          <td><b>{Number(row.amount).toFixed(2)} {row.currency_code}</b><small>{Number(row.coins).toLocaleString()} coins</small></td>
          <td><span className={row.status === 'completed' ? 'tag good' : row.status === 'created' ? 'tag warning' : 'tag bad'}>{row.status}</span></td>
          <td>{row.provider}<small>{row.provider_order_id || 'No provider order ID'}</small></td>
          <td>{new Date(row.created_at).toLocaleString()}</td>
          <td>{row.archived_at ? <><span className="tag">Archived</span><small>{new Date(row.archived_at).toLocaleString()}</small></> : 'Active record'}</td>
          <td><button className="mini" disabled={busy} onClick={() => void setVisibility(row.user_id, true)}>Hide user history</button><button className="mini" disabled={busy} onClick={() => void setVisibility(row.user_id, false)}>Show user history</button></td>
        </tr>)}
      </tbody></table>{!filtered.length && <p className="empty">No recharge records match these filters.</p>}</div>
    </section>
    <section className="panel">
      <div className="section-head"><div><div className="eyebrow">OWNER ACCOUNT</div><h2>My payment-history visibility</h2><p>Applies to the signed-in Super Admin account as well as regular users’ own visibility preferences.</p></div></div>
      <div className="recharge-visibility"><span>My payment history is currently <b>{hideOwnHistory ? 'hidden' : 'shown'}</b> in the user-facing history view.</span><button disabled={busy || !currentUserId} onClick={() => void setVisibility(currentUserId, !hideOwnHistory)}>{hideOwnHistory ? 'Show my history' : 'Hide my history'}</button></div>
      <p className="hint">Hiding history changes display visibility only. It does not delete payment records, cancel transactions, reverse credits or alter balances.</p>
    </section>
  </div>
}
