import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import './verification-admin.css'

type VerificationRequest = {
  request_id: string
  user_id: string
  email: string
  display_name: string | null
  username: string | null
  evidence_url: string
  statement: string
  status: 'pending' | 'approved' | 'rejected'
  review_note: string
  created_at: string
  reviewed_at: string | null
  verified_at: string | null
}
type AccountResult = {
  user_id: string
  email: string
  display_name: string | null
  username: string | null
  verified_at: string | null
}

function dateLabel(value: string | null) {
  return value ? new Date(value).toLocaleString() : '—'
}

export default function VerificationAdmin() {
  const [requests, setRequests] = useState<VerificationRequest[]>([])
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const pageSize = 50
  const [accounts, setAccounts] = useState<AccountResult[]>([])
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [publicNote, setPublicNote] = useState('')
  const [busyId, setBusyId] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingAccounts, setLoadingAccounts] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); setError('Supabase is not configured.'); return }
    setLoading(true)
    setError('')
    const { data, error: loadError } = await supabase.rpc('admin_list_verification_requests')
    if (loadError) setError(loadError.message)
    else setRequests((data ?? []) as VerificationRequest[])
    setLoading(false)
  }, [])

  const loadAccounts = useCallback(async (searchText = '', pageNumber = 0) => {
    if (!supabase) { setLoadingAccounts(false); setError('Supabase is not configured.'); return }
    setLoadingAccounts(true)
    const { data, error: searchError } = await supabase.rpc('admin_search_verification_accounts', {
      p_search: searchText.trim(), p_limit: pageSize, p_offset: pageNumber * pageSize,
    })
    if (searchError) { setError(searchError.message); setAccounts([]); setHasMore(false) }
    else {
      const rows = (data ?? []) as AccountResult[]
      setAccounts(rows)
      setHasMore(rows.length === pageSize)
    }
    setLoadingAccounts(false)
  }, [])

  useEffect(() => {
    void load()
    void loadAccounts('', 0)
  }, [load, loadAccounts])

  async function review(request: VerificationRequest, status: 'approved' | 'rejected') {
    if (!supabase || busyId) return
    setBusyId(request.request_id)
    setError('')
    setNotice('')
    const { error: actionError } = await supabase.rpc('admin_review_verification_request', {
      p_request_id: request.request_id,
      p_status: status,
      p_review_note: notes[request.request_id]?.trim() ?? '',
    })
    if (actionError) setError(actionError.message)
    else {
      setNotice(status === 'approved' ? 'Account approved and verified. The public checkmark is now active.' : 'Verification request rejected.')
      await Promise.all([load(), loadAccounts(query.trim(), page)])
    }
    setBusyId('')
  }

  async function searchAccounts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || query.trim().length === 1) { setError('Enter at least two characters or clear search to browse all accounts.'); return }
    setBusyId('search')
    setError('')
    const { data, error: searchError } = await supabase.rpc('admin_search_verification_accounts', { p_search: query.trim(), p_limit: pageSize, p_offset: 0 })
    if (searchError) setError(searchError.message)
    else { const rows = (data ?? []) as AccountResult[]; setAccounts(rows); setHasMore(rows.length === pageSize); setPage(0) }
    setBusyId('')
  }

  async function setManualVerification(account: AccountResult, verified: boolean) {
    if (!supabase || busyId) return
    const note = verified ? publicNote.trim() : ''
    if (verified && note.length > 240) { setError('Public note must be 240 characters or fewer.'); return }
    setBusyId(account.user_id)
    setError('')
    setNotice('')
    const { error: actionError } = await supabase.rpc('admin_set_verified_account', {
      p_user_id: account.user_id, p_verified: verified, p_public_note: note,
    })
    if (actionError) setError(actionError.message)
    else {
      setNotice(verified ? 'Account manually verified.' : 'Account verification revoked.')
      setAccounts(current => current.map(item => item.user_id === account.user_id
        ? { ...item, verified_at: verified ? new Date().toISOString() : null } : item))
      await load()
    }
    setBusyId('')
  }

  const visibleRequests = requests.filter(request => filter === 'all' || request.status === filter)
  const pendingCount = requests.filter(request => request.status === 'pending').length

  return <section className="vadmin">
    <header className="vadmin-header">
      <div><span className="vadmin-eyebrow">IDENTITY & TRUST</span><h2>Account Verification</h2><p>Review public identity evidence, approve verification requests and manage verified accounts.</p></div>
      <button type="button" onClick={() => void Promise.all([load(), loadAccounts(query.trim(), page)])} disabled={loading || loadingAccounts || Boolean(busyId)}>↻ Refresh</button>
    </header>
    <div className="vadmin-stats">
      <article><strong>{pendingCount}</strong><span>Pending requests</span></article>
      <article><strong>{requests.filter(item => item.status === 'approved').length}</strong><span>Approved requests</span></article>
      <article><strong>{requests.filter(item => item.status === 'rejected').length}</strong><span>Rejected requests</span></article>
      <article><strong>{accounts.filter(item => item.verified_at).length}</strong><span>Verified in search results</span></article>
    </div>
    {error && <div className="vadmin-alert error" role="alert">{error}</div>}
    {notice && <div className="vadmin-alert success" role="status">{notice}</div>}
    <section className="vadmin-panel">
      <div className="vadmin-panel-heading"><div><h3>Verification applications</h3><p>Applicants submit a public HTTPS website or social profile for independent review.</p></div>
        <select value={filter} onChange={event => setFilter(event.target.value as typeof filter)} aria-label="Filter verification requests">
          <option value="pending">Pending ({pendingCount})</option><option value="all">All requests</option><option value="approved">Approved</option><option value="rejected">Rejected</option>
        </select>
      </div>
      {loading ? <p className="vadmin-empty">Loading verification queue…</p> : visibleRequests.length === 0 ? <p className="vadmin-empty">No {filter === 'all' ? '' : filter + ' '}verification requests.</p> :
        <div className="vadmin-list">{visibleRequests.map(request => <article className="vadmin-request" key={request.request_id}>
          <div className="vadmin-request-top"><div><strong>{request.display_name || request.username || 'Tikora member'}</strong><span>@{request.username || '—'} · {request.email}</span></div><span className={'vadmin-status ' + request.status}>{request.status}</span></div>
          <div className="vadmin-meta">Submitted {dateLabel(request.created_at)} · User ID {request.user_id}</div>
          <p className="vadmin-statement">{request.statement || 'No additional statement supplied.'}</p>
          <a href={request.evidence_url} target="_blank" rel="noopener noreferrer">{request.evidence_url}</a>
          {request.review_note && <p className="vadmin-note">Previous review note: {request.review_note}</p>}
          {request.status === 'pending' && <div className="vadmin-review">
            <input aria-label="Review note" maxLength={500} value={notes[request.request_id] ?? ''} onChange={event => setNotes(current => ({ ...current, [request.request_id]: event.target.value }))} placeholder="Optional decision note" />
            <button type="button" disabled={Boolean(busyId)} onClick={() => void review(request, 'approved')}>Approve & verify</button>
            <button type="button" className="secondary" disabled={Boolean(busyId)} onClick={() => void review(request, 'rejected')}>Reject</button>
          </div>}
          {request.status === 'approved' && <p className="vadmin-approved">✓ Verified {dateLabel(request.verified_at)}</p>}
        </article>)}</div>}
    </section>
    <section className="vadmin-panel">
      <div className="vadmin-panel-heading"><div><h3>All Tikora accounts</h3><p>Browse all registered accounts, 50 per page. Search by email, display name or username.</p></div></div>
      <form className="vadmin-search" onSubmit={searchAccounts}>
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search email, display name or username — blank shows all" aria-label="Search accounts" />
        <button type="submit" disabled={loadingAccounts || Boolean(busyId)}>{loadingAccounts ? 'Loading…' : 'Search accounts'}</button>
      </form>
      <label className="vadmin-public-note">Optional public verification note (max 240 characters)<input maxLength={240} value={publicNote} onChange={event => setPublicNote(event.target.value)} placeholder="Official creator / public figure" /></label>
      <div className="vadmin-table-wrap"><table className="vadmin-table"><thead><tr><th>Account</th><th>Email</th><th>Status</th><th>Verified since</th><th>Action</th></tr></thead><tbody>
        {accounts.map(account => <tr key={account.user_id}><td><strong>{account.display_name || account.username || 'Tikora member'}</strong><small>@{account.username || '—'}</small></td><td>{account.email || '—'}</td><td><span className={'vadmin-status ' + (account.verified_at ? 'approved' : 'pending')}>{account.verified_at ? 'Verified' : 'Not verified'}</span></td><td>{dateLabel(account.verified_at)}</td><td>{account.verified_at ? <button className="secondary" type="button" disabled={Boolean(busyId)} onClick={() => void setManualVerification(account, false)}>Remove verification</button> : <button type="button" disabled={Boolean(busyId)} onClick={() => void setManualVerification(account, true)}>Add verification</button>}</td></tr>)}
        {loadingAccounts && <tr><td colSpan={5}>Loading accounts…</td></tr>}
        {!loadingAccounts && accounts.length === 0 && <tr><td colSpan={5}>No accounts found.</td></tr>}
      </tbody></table></div>
      <div className="vadmin-pagination"><span>Page {page + 1} · {accounts.length} accounts shown</span><div>
        <button type="button" className="secondary" disabled={page === 0 || loadingAccounts || Boolean(busyId)} onClick={() => { const next = Math.max(0, page - 1); setPage(next); void loadAccounts(query.trim(), next) }}>Previous</button>
        <button type="button" disabled={!hasMore || loadingAccounts || Boolean(busyId)} onClick={() => { const next = page + 1; setPage(next); void loadAccounts(query.trim(), next) }}>Next</button>
      </div></div>
    </section>
    <p className="vadmin-footnote">Verification is a platform identity designation, not an endorsement. Only authorized administrators can approve, grant or revoke the public checkmark. Every decision is recorded in the administrative audit log.</p>
  </section>
}
