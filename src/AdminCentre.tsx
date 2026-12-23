import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { tikoraApi } from './lib/api'
import './admin-centre.css'
import { TikoraIcon3D } from './TikoraIcon3D'
import SupabaseControlCentre from './SupabaseControlCentre'
import LiveKitControlCentre from './LiveKitControlCentre'
import RenderControlCentre from './RenderControlCentre'
import WalletPackagesAdmin from './WalletPackagesAdmin'
import AdminPromotionalGifts from './AdminPromotionalGifts'
import LiveProBadgeAdmin from './LiveProBadgeAdmin'
import GifterBadgeAdmin from './GifterBadgeAdmin'
import VerificationAdmin from './VerificationAdmin'
import CompanyManagement from './CompanyManagement'
import DiagnosticsCentre from './DiagnosticsCentre'
import PaymentMerchantAdmin from './PaymentMerchantAdmin'

type AdminRole = 'super_admin' | 'admin'
type Dashboard = {
  accounts: number
  active_accounts: number
  banned_accounts: number
  posts: number
  live_now: number
  open_reports: number
  pending_verifications: number
  admins: number
  wallet_coins: number
  recent_reports: number
}
type Account = {
  user_id: string
  email: string
  display_name: string | null
  username: string | null
  created_at: string
  account_status: string
  admin_role: AdminRole | null
  wallet_coins: number
  live_pro: boolean
}
type Report = {
  report_id: string
  reporter_id: string
  reporter_name: string
  reported_user_id: string
  reported_name: string
  reason: string
  details: string | null
  source: string
  status: string
  created_at: string
}
type AuditEntry = { id: number; actor_email: string | null; action: string; target_user_id: string | null; details: Record<string, unknown>; created_at: string }
type AdminAccessAssignment = { permission_key: string; effect: 'grant' | 'deny'; scope_type: 'global' | 'queue' | 'resource'; scope_id: string | null; scope_key: string | null; role_key: string; allowed_scope_types: string[] }
type AdminAccessContext = { user_id: string; is_legacy_admin: boolean; is_super_admin: boolean; permission_assignments: AdminAccessAssignment[] }

type Tab = 'overview' | 'company' | 'accounts' | 'livepro' | 'gifter' | 'verification' | 'reports' | 'audit' | 'administrators' | 'supabase' | 'livekit' | 'render' | 'wallet' | 'promotional-gifts' | 'diagnostics' | 'payments'

function formatDate(value: string) {
  return new Date(value).toLocaleString()
}

function StatCard({ label, value, detail }: { label: string; value: number | string; detail: string }) {
  return <article className="admin-stat"><span>{label}</span><strong>{Number(value).toLocaleString()}</strong><small>{detail}</small></article>
}

export default function AdminCentre({ session }: { session: Session | null }) {
  const [role, setRole] = useState<AdminRole | null>(null)
  const [tab, setTab] = useState<Tab>('overview')
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [accessContext, setAccessContext] = useState<AdminAccessContext | null>(null)
  const [search, setSearch] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminRole, setAdminRole] = useState<'admin' | 'super_admin' | 'remove'>('admin')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!supabase || !session) {
      setLoading(false)
      setRole(null)
      return
    }
    setLoading(true)
    setError('')
    const { data: grant, error: grantError } = await supabase
      .from('tikora_admins').select('role').eq('user_id', session.user.id).maybeSingle()
    if (grantError || !grant) {
      setRole(null)
      setError(grantError?.message ?? 'This account does not have Tikora administrator authorization.')
      setLoading(false)
      return
    }
    setRole(grant.role as AdminRole)
    const { data: accessData, error: accessError } = await supabase.rpc('admin_get_access_context')
    if (accessError) {
      setAccessContext(null)
      setError('Could not load the administrator permission context: ' + accessError.message)
    } else {
      setAccessContext(accessData as AdminAccessContext)
    }
    const apiEnabled = import.meta.env.VITE_TIKORA_API_ENABLED === 'true' && Boolean(import.meta.env.VITE_TIKORA_API_URL)
    const fromApi = <T,>(path: string) => tikoraApi<T>(path)
      .then(data => ({ data, error: null }))
      .catch(cause => ({ data: null, error: { message: cause instanceof Error ? cause.message : 'The Admin Centre request failed.' } }))
    const [overview, userRows, reportRows, auditRows, liveProRows] = await Promise.all([
      apiEnabled
        ? fromApi<Dashboard>('/v1/admin/dashboard')
        : supabase.rpc('admin_get_dashboard'),
      apiEnabled
        ? fromApi<Account[]>('/v1/admin/accounts?search=' + encodeURIComponent(search.trim()))
        : supabase.rpc('admin_list_accounts', { p_search: search.trim() || undefined }),
      apiEnabled
        ? fromApi<Report[]>('/v1/admin/reports')
        : supabase.rpc('admin_list_reports'),
      apiEnabled
        ? fromApi<AuditEntry[]>('/v1/admin/audit-log')
        : supabase.rpc('admin_list_audit_log'),
      supabase.from('user_badges').select('user_id').eq('badge_id', 'live_pro'),
    ])
    const firstError = overview.error ?? userRows.error ?? reportRows.error ?? auditRows.error ?? liveProRows.error
    if (firstError) setError(firstError.message)
    if (!overview.error) setDashboard(overview.data as unknown as Dashboard)
    if (!userRows.error && !liveProRows.error) {
      const liveProIds = new Set((liveProRows.data ?? []).map((row: { user_id: string }) => row.user_id))
      setAccounts(((userRows.data ?? []) as Omit<Account, 'live_pro'>[]).map(account => ({ ...account, live_pro: liveProIds.has(account.user_id) })))
    }
    if (!reportRows.error) setReports((reportRows.data ?? []) as Report[])
    if (!auditRows.error) setAudit((auditRows.data ?? []) as AuditEntry[])
    setLoading(false)
  }, [session?.user.id, search])

  useEffect(() => { void load() }, [load])

  async function runAction(action: () => PromiseLike<{ error: { message: string } | null }>, success: string) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await action()
      if (result.error) throw new Error(result.error.message)
      setNotice(success)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The administrative action failed.')
    } finally {
      setBusy(false)
    }
  }

  async function changeAccount(account: Account) {
    if (!supabase) return
    const banning = account.account_status !== 'banned'
    let reason: string | null = null
    if (banning) {
      reason = window.prompt('Enter the moderation reason. This is recorded in the admin audit log:')?.trim() ?? null
      if (!reason) return
    } else if (!window.confirm('Restore this account to its previous active/deactivated state?')) return
    await runAction(
      () => import.meta.env.VITE_TIKORA_API_ENABLED === 'true' && import.meta.env.VITE_TIKORA_API_URL
        ? tikoraApi<boolean>('/v1/admin/accounts/' + account.user_id + '/status', {
            method: 'PATCH', body: { status: banning ? 'banned' : 'active', reason: reason ?? '' },
          }).then(() => ({ error: null }))
        : supabase!.rpc('admin_set_account_status', {
            p_user_id: account.user_id, p_status: banning ? 'banned' : 'active', p_reason: reason ?? undefined,
          }),
      banning ? 'Account banned. The restriction is enforced by Tikora account-lifecycle checks.' : 'Account restriction lifted.',
    )
  }

  async function changeLivePro(account: Account) {
    if (!supabase) return
    const granting = !account.live_pro
    const reason = window.prompt(
      granting ? 'Reason for granting the Live Pro badge (optional):' : 'Reason for removing the Live Pro badge (optional):',
    )
    if (reason === null) return
    await runAction(
      () => supabase!.rpc('admin_set_live_pro_badge', {
        p_user_id: account.user_id,
        p_grant: granting,
        ...(reason.trim() ? { p_reason: reason.trim() } : {}),
      }),
      granting ? 'Live Pro badge granted.' : 'Live Pro badge removed.',
    )
  }

  async function updateReport(report: Report, status: string) {
    if (!supabase) return
    await runAction(
      () => import.meta.env.VITE_TIKORA_API_ENABLED === 'true' && import.meta.env.VITE_TIKORA_API_URL
        ? tikoraApi<boolean>('/v1/admin/reports/' + report.report_id, { method: 'PATCH', body: { status } }).then(() => ({ error: null }))
        : supabase!.rpc('admin_update_report', { p_report_id: report.report_id, p_status: status }),
      'Report status updated.',
    )
  }

  async function updateAdminRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !adminEmail.trim()) return
    await runAction(
      () => supabase!.rpc('admin_set_role', { p_email: adminEmail.trim(), p_role: adminRole }),
      'Administrator permissions updated.',
    )
    setAdminEmail('')
  }

  if (loading && !role) return <section className="admin-centre"><div className="admin-loading">Checking administrator authorization…</div></section>
  if (!role) return <section className="admin-centre"><div className="admin-denied"><span><TikoraIcon3D name="shield" size={30} /></span><h1>Admin Centre restricted</h1><p>{error || 'Sign in with an authorized Tikora administrator account.'}</p></div></section>

  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' }, { id: 'diagnostics', label: 'System Health & Diagnostics' }, { id: 'company', label: 'Company Management' }, { id: 'accounts', label: 'Accounts' }, { id: 'livepro', label: 'Live Pro Badges' }, { id: 'gifter', label: 'Gifter Badges' }, { id: 'verification', label: 'Verification Accounts' },
    { id: 'reports', label: 'Reports & safety' }, { id: 'audit', label: 'Audit log' },
    ...(role === 'super_admin' ? [
      { id: 'administrators' as const, label: 'Admin access' },
      { id: 'supabase' as const, label: 'Supabase Control' },
      { id: 'livekit' as const, label: 'LiveKit Control' },
      { id: 'render' as const, label: 'Render Control' },
      { id: 'payments' as const, label: 'Payment Merchants' },
    ] : []),
    { id: 'wallet', label: 'Wallet & coins' },
    ...(role === 'super_admin' ? [{ id: 'promotional-gifts' as const, label: 'Promotional Coins & Gifts' }] : []),
  ]

  return <section className="admin-centre">
    <header className="admin-header">
      <div><div className="admin-eyebrow">TIKORA PLATFORM CONTROL</div><h1>Admin Centre</h1><p>Secure platform operations, account safety and administrator access.</p></div>
      <div className="admin-identity"><span className="admin-shield"><TikoraIcon3D name="admin" size={23} /></span><span><strong>{role === 'super_admin' ? 'Super Admin' : 'Administrator'}</strong><small>{session?.user.email}</small></span></div>
    </header>
    <nav className="admin-tabs" aria-label="Admin Centre sections">
      {tabs.map(item => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => setTab(item.id)}>{item.id === 'payments' ? <TikoraIcon3D name="payment-gateway" size={17} /> : null}{item.label}</button>)}
      <button className="admin-refresh" onClick={() => void load()} disabled={busy}>↻ Refresh</button>
    </nav>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    {loading && <div className="admin-loading">Refreshing secure platform data…</div>}

    {tab === 'company' && <CompanyManagement />}
    {tab === 'diagnostics' && <DiagnosticsCentre canRecover={role === 'super_admin'} />}
    {tab === 'overview' && <div className="admin-content">
      <div className="admin-section-title"><div><h2>Platform overview</h2><p>Live counts returned by protected database functions.</p></div></div>
      <div className="admin-stat-grid">
        <StatCard label="Registered accounts" value={dashboard?.accounts ?? 0} detail="All registered accounts" />
        <StatCard label="Active accounts" value={dashboard?.active_accounts ?? 0} detail="Not currently restricted" />
        <StatCard label="Banned accounts" value={dashboard?.banned_accounts ?? 0} detail="Account lifecycle restrictions" />
        <StatCard label="Posts" value={dashboard?.posts ?? 0} detail="Published platform posts" />
        <StatCard label="LIVE rooms" value={dashboard?.live_now ?? 0} detail="Currently marked live" />
        <StatCard label="Open reports" value={dashboard?.open_reports ?? 0} detail="Open or under review" />
        <StatCard label="Verification queue" value={dashboard?.pending_verifications ?? 0} detail="Awaiting review" />
        <StatCard label="Administrators" value={dashboard?.admins ?? 0} detail="Assigned admin accounts" />
      </div>
      <div className="admin-note"><strong>Financial integrity</strong><span>Wallet coin totals are shown for oversight only. Direct balance edits are intentionally not exposed here; all coin movements must use audited, transaction-safe payment and ledger workflows.</span></div>
      <section className="admin-note" aria-labelledby="admin-permissions-heading"><strong id="admin-permissions-heading">Department permission context</strong><span>Server-reported assignments for this signed-in administrator. These labels are informational; every protected operation must still be authorised by its backend endpoint.</span>{accessContext?.permission_assignments?.length ? <ul>{accessContext.permission_assignments.map((assignment, index) => <li key={assignment.permission_key + ':' + assignment.scope_type + ':' + (assignment.scope_id ?? 'global') + ':' + assignment.effect + ':' + index}><code>{assignment.permission_key}</code> — {assignment.effect}, {assignment.scope_type}{assignment.scope_key ? ' · ' + assignment.scope_key : ''}{assignment.scope_id ? ' scope' : ''}{assignment.role_key ? ' · ' + assignment.role_key : ''}</li>)}</ul> : <small>No department assignments are currently active for this account.</small>}</section>
    </div>}

    {tab === 'accounts' && <div className="admin-content">
      <div className="admin-section-title"><div><h2>Account management</h2><p>Search registered accounts, inspect roles and apply reversible account restrictions.</p></div></div>
      <form className="admin-search" onSubmit={event => { event.preventDefault(); void load() }}><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search email, display name or username" /><button type="submit">Search</button></form>
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Account</th><th>Email</th><th>Created</th><th>Status</th><th>Role</th><th>Coins</th><th>Live Pro</th><th>Action</th></tr></thead><tbody>
        {accounts.map(account => <tr key={account.user_id}><td><strong>{account.display_name || account.username || 'Tikora user'}</strong><small>@{account.username || '—'}</small></td><td>{account.email}</td><td>{formatDate(account.created_at)}</td><td><span className={'admin-status ' + account.account_status}>{account.account_status}</span></td><td>{account.admin_role || 'Member'}</td><td>{Number(account.wallet_coins).toLocaleString()}</td><td><button className={account.live_pro ? 'admin-live-pro-action granted' : 'admin-live-pro-action'} disabled={busy} onClick={() => void changeLivePro(account)}>{account.live_pro ? 'Remove badge' : 'Grant badge'}</button></td><td>{account.admin_role === 'super_admin' ? <span className="admin-protected">Protected</span> : <button className="admin-row-action" disabled={busy} onClick={() => void changeAccount(account)}>{account.account_status === 'banned' ? 'Restore' : 'Ban account'}</button>}</td></tr>)}
        {!accounts.length && <tr><td colSpan={8}>No matching accounts found.</td></tr>}
      </tbody></table></div>
      <p className="admin-footnote">Account bans are recorded with a reason and enforced by Tikora’s existing account-lifecycle checks. Super Admin accounts cannot be banned from this screen.</p>
    </div>}

    {tab === 'livepro' && <LiveProBadgeAdmin />}
    {tab === 'gifter' && <GifterBadgeAdmin />}

    {tab === 'reports' && <div className="admin-content">
      <div className="admin-section-title"><div><h2>Reports & safety</h2><p>Review member reports and track their resolution.</p></div></div>
      <div className="admin-report-list">{reports.map(report => <article className="admin-report" key={report.report_id}>
        <div className="admin-report-top"><span className={'admin-status ' + report.status}>{report.status}</span><time>{formatDate(report.created_at)}</time></div>
        <h3>{report.reason}</h3><p>{report.details || 'No additional details provided.'}</p>
        <div className="admin-report-meta">Reported by <strong>{report.reporter_name}</strong> · Reported account <strong>{report.reported_name}</strong> · Source: {report.source}</div>
        <div className="admin-report-actions">
          {(['open','reviewing','resolved','dismissed'] as const).map(status => <button key={status} className={report.status === status ? 'selected' : ''} disabled={busy || report.status === status} onClick={() => void updateReport(report,status)}>{status}</button>)}
        </div>
      </article>)}{!reports.length && <div className="admin-empty">No user reports have been submitted.</div>}</div>
    </div>}

    {tab === 'audit' && <div className="admin-content">
      <div className="admin-section-title"><div><h2>Administrative audit log</h2><p>Recent administrator actions and recorded metadata.</p></div></div>
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Time</th><th>Administrator</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody>
        {audit.map(entry => <tr key={entry.id}><td>{formatDate(entry.created_at)}</td><td>{entry.actor_email || 'System'}</td><td>{entry.action}</td><td>{entry.target_user_id || '—'}</td><td><code>{JSON.stringify(entry.details)}</code></td></tr>)}
        {!audit.length && <tr><td colSpan={5}>No administrative actions recorded yet.</td></tr>}
      </tbody></table></div>
    </div>}

    {tab === 'administrators' && role === 'super_admin' && <div className="admin-content">
      <div className="admin-section-title"><div><h2>Administrator access</h2><p>Grant, change or revoke administrative roles for verified Tikora accounts.</p></div></div>
      <form className="admin-role-form" onSubmit={updateAdminRole}>
        <label>Verified account email<input type="email" required value={adminEmail} onChange={event => setAdminEmail(event.target.value)} placeholder="person@example.com" /></label>
        <label>Permission level<select value={adminRole} onChange={event => setAdminRole(event.target.value as typeof adminRole)}><option value="admin">Administrator</option><option value="super_admin">Super Admin</option><option value="remove">Remove admin access</option></select></label>
        <button type="submit" disabled={busy || !adminEmail.trim()}>Apply access change</button>
      </form>
      <div className="admin-note"><strong>High-privilege access</strong><span>Only a Super Admin can manage administrator roles. Only verified email accounts can receive access. Role changes are written to the audit log.</span></div>
    </div>}
    {tab === 'supabase' && role === 'super_admin' && <SupabaseControlCentre />}
    {tab === 'livekit' && role === 'super_admin' && <LiveKitControlCentre />}
    {tab === 'render' && role === 'super_admin' && <RenderControlCentre onOpenSupabase={() => setTab('supabase')} />}
    {tab === 'wallet' && <WalletPackagesAdmin />}
    {tab === 'payments' && role === 'super_admin' && <PaymentMerchantAdmin />}
    {tab === 'promotional-gifts' && <AdminPromotionalGifts />}
    {tab === 'verification' && <VerificationAdmin />}
  </section>
}
