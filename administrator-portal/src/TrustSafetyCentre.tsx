import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

type Report = {
  report_id: string
  reporter_name: string
  reported_user_id: string
  reported_name: string
  reason: string
  details: string | null
  source: string
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed'
  created_at: string
}
type FinancialCase = {
  id: string
  provider: string
  payment_environment: string
  case_type: string
  status: string
  amount: number | string | null
  currency_code: string | null
  coins_affected: number
  reason: string | null
  created_at: string
  updated_at: string
}

const date = (value: string) => new Date(value).toLocaleString()
const amount = (value: number | string | null, currency: string | null) => {
  const numericValue = value == null ? null : Number(value)
  if (numericValue == null || !Number.isFinite(numericValue)) return 'Amount not supplied'
  const currencyCode = currency && /^[A-Z]{3}$/.test(currency) ? currency : 'USD'
  return new Intl.NumberFormat(undefined, {
    style: 'currency', currency: currencyCode, maximumFractionDigits: 2,
  }).format(numericValue)
}

export default function TrustSafetyCentre({
  db,
  onOpenFinance,
}: {
  db: SupabaseClient
  onOpenFinance: () => void
}) {
  const [reports, setReports] = useState<Report[]>([])
  const [cases, setCases] = useState<FinancialCase[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const [reportResult, caseResult] = await Promise.all([
      db.rpc('admin_list_reports'),
      db.from('wallet_financial_cases')
        .select('id,provider,payment_environment,case_type,status,amount,currency_code,coins_affected,reason,created_at,updated_at')
        .order('updated_at', { ascending: false })
        .limit(100),
    ])
    const failures: string[] = []
    if (reportResult.error) failures.push('Member reports: ' + reportResult.error.message)
    else setReports((reportResult.data ?? []) as Report[])
    if (caseResult.error) failures.push('Payment-risk cases: ' + caseResult.error.message)
    else setCases((caseResult.data ?? []) as FinancialCase[])
    if (failures.length) setError(failures.join(' · '))
    setLoading(false)
  }, [db])

  useEffect(() => { void load() }, [load])

  async function updateReport(report: Report, status: Report['status']) {
    if (busy || report.status === status) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data, error: actionError } = await db.rpc('admin_update_report', {
        p_report_id: report.report_id,
        p_status: status,
      })
      if (actionError) throw actionError
      if (data !== true) throw new Error('The report was not found or could not be updated.')
      setNotice('Report status updated and recorded by the existing administrator audit workflow.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The report could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  async function restrictAccount(report: Report) {
    if (busy) return
    const reason = window.prompt('Enter the reason for restricting this account. This action is recorded in the administrator audit log:')?.trim()
    if (!reason) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data, error: actionError } = await db.rpc('admin_set_account_status', {
        p_user_id: report.reported_user_id,
        p_status: 'banned',
        p_reason: reason,
      })
      if (actionError) throw actionError
      if (data !== true) throw new Error('The account restriction was not applied.')
      setNotice('Account restriction applied through the existing audited account-moderation workflow.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The account restriction could not be applied.')
    } finally {
      setBusy(false)
    }
  }

  const openReports = reports.filter(report => report.status === 'open' || report.status === 'reviewing').length
  const openCases = cases.filter(item => ['opened', 'under_review'].includes(item.status)).length

  return <div className="page-stack">
    <section className="hero-panel">
      <div>
        <div className="eyebrow">PLATFORM-WIDE MEMBER PROTECTION</div>
        <h2>Trust &amp; Safety Centre</h2>
        <p>Review reports and provider-raised payment cases using TIKORA’s existing moderation, financial and audit controls.</p>
      </div>
      <span className="tag premium">Owner control</span>
    </section>
    <section className="stat-grid">
      <article className="stat-card"><small>Member reports</small><strong>{reports.length.toLocaleString()}</strong><span>{openReports.toLocaleString()} open or reviewing</span></article>
      <article className="stat-card"><small>Payment-risk cases</small><strong>{cases.length.toLocaleString()}</strong><span>{openCases.toLocaleString()} open or under review</span></article>
      <article className="stat-card"><small>Moderation model</small><strong>Human review</strong><span>Reports do not automatically ban accounts</span></article>
    </section>
    {error && <div className="alert error" role="alert">{error}</div>}
    {notice && <div className="alert success" role="status">{notice}</div>}
    <section className="panel">
      <div className="section-head">
        <div><div className="eyebrow">COMMUNITY SAFETY</div><h2>Member reports</h2></div>
        <button className="mini" disabled={loading || busy} onClick={() => void load()}>Refresh</button>
      </div>
      <p className="hint">Reports are submitted through the existing TIKORA reporting flow. Review each case before taking account action; changing a report status does not itself restrict the reported account.</p>
      {loading && <p className="empty">Loading report queue…</p>}
      {!loading && reports.map(report => <article className="record" key={report.report_id}>
        <div>
          <b>{report.reason}</b>
          <small>{report.status} · {date(report.created_at)} · Source: {report.source}</small>
          <p>{report.details || 'No additional details supplied.'}</p>
          <small>Reported by {report.reporter_name} · Account {report.reported_name} · ID {report.reported_user_id}</small>
        </div>
        <div className="record-actions">
          {(['open', 'reviewing', 'resolved', 'dismissed'] as const).map(status =>
            <button className="mini" key={status} disabled={busy || report.status === status} onClick={() => void updateReport(report, status)}>{status}</button>
          )}
          <button className="mini danger-mini" disabled={busy} onClick={() => void restrictAccount(report)}>Restrict account</button>
        </div>
      </article>)}
      {!loading && reports.length === 0 && <p className="empty">No member reports were returned.</p>}
    </section>
    <section className="panel">
      <div className="section-head">
        <div><div className="eyebrow">PAYMENT &amp; COIN PROTECTION</div><h2>Provider financial cases</h2></div>
        <button className="mini" onClick={onOpenFinance}>Open Financial Management</button>
      </div>
      <p className="hint">These records originate from existing provider dispute, refund and reversal workflows. This panel is read-only: settlement, refund and coin-reversal actions remain in Financial Management, where their ledger safeguards apply.</p>
      {cases.map(item => <article className="record" key={item.id}>
        <div>
          <b>{item.provider.toUpperCase()} · {item.case_type.replaceAll('_', ' ')}</b>
          <small>{item.status.replaceAll('_', ' ')} · {item.payment_environment} · Updated {date(item.updated_at)}</small>
          <p>{amount(item.amount, item.currency_code)} · {Number(item.coins_affected).toLocaleString()} coins affected</p>
          {item.reason && <small>{item.reason}</small>}
        </div>
        <span className={['opened', 'under_review'].includes(item.status) ? 'tag warning' : 'tag'}>{item.status.replaceAll('_', ' ')}</span>
      </article>)}
      {!cases.length && !loading && <p className="empty">No provider financial cases were returned.</p>}
    </section>
    <section className="panel">
      <div className="eyebrow">ENFORCEMENT SAFEGUARDS</div>
      <h2>Operational boundaries</h2>
      <div className="record"><div><b>Account restrictions</b><small>Use the existing audited account-moderation RPC. Super Admin protections and prior deactivation state are preserved.</small></div></div>
      <div className="record"><div><b>Appeals</b><small>Verification and LIVE PRO appeals remain in the existing Appeals queue. Do not treat a report as an appeal or merge these workflows.</small></div></div>
      <div className="record"><div><b>Financial decisions</b><small>Do not automatically confiscate purchased coins or make ledger changes from a risk flag. Provider cases must be reviewed and handled through the audited financial workflow.</small></div></div>
      <div className="record"><div><b>Automated risk scoring</b><small>No automated score is presented as proof of fraud. Provider evidence and human review are required before consequential enforcement.</small></div></div>
    </section>
  </div>
}
