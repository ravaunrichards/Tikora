import { useState } from 'react'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import './diagnostics-centre.css'

type CheckStatus = 'passed' | 'failed' | 'warning'
type Check = { id: string; label: string; status: CheckStatus; detail: string; checkedAt: string }
type CheckResult = Omit<Check, 'checkedAt'>

function safeMessage(value: unknown) {
  const message = value instanceof Error ? value.message : String(value ?? 'Unknown error')
  return message
    .replace(/Bearer\\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [redacted]')
    .replace(/eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+/g, '[redacted token]')
    .replace(/(password|secret|service.role.key|access.token)\\s*[:=]\\s*[^\\s,;]+/gi, '$1=[redacted]')
    .slice(0, 240)
}

export default function DiagnosticsCentre() {
  const [checks, setChecks] = useState<Check[]>([])
  const [running, setRunning] = useState(false)
  const [lastRun, setLastRun] = useState<string | null>(null)
  const [summary, setSummary] = useState('Run diagnostics to inspect the Admin Centre and connected Supabase services.')

  async function runDiagnostics() {
    if (running) return
    setRunning(true)
    setSummary('Running safe, read-only checks…')
    const results: CheckResult[] = []
    const add = (result: CheckResult) => results.push(result)

    try {
      const browserAvailable = typeof window !== 'undefined' && typeof navigator !== 'undefined'
      add({
        id: 'frontend',
        label: 'Frontend runtime',
        status: browserAvailable ? 'passed' : 'failed',
        detail: browserAvailable ? 'Browser runtime is available.' : 'Browser runtime is unavailable.',
      })

      if (!isSupabaseConfigured || !supabase) {
        add({
          id: 'supabase-config',
          label: 'Supabase client configuration',
          status: 'warning',
          detail: 'Supabase is not configured in this environment. This is expected in an offline/local preview and is not reported as a service failure.',
        })
        add({ id: 'auth-service', label: 'Supabase authentication service', status: 'warning', detail: 'Not tested because Supabase is not configured.' })
        add({ id: 'database-rpc', label: 'Protected database RPC', status: 'warning', detail: 'Not tested because Supabase is not configured.' })
      } else {
        add({
          id: 'supabase-config',
          label: 'Supabase client configuration',
          status: 'passed',
          detail: 'Supabase client is configured. Credentials are not displayed.',
        })

        let authenticatedUserId: string | null = null
        try {
          // getUser() verifies the current user with the Auth server; getSession() only reads local session state.
          const { data, error } = await supabase.auth.getUser()
          if (error) {
            add({ id: 'auth-service', label: 'Supabase authentication service', status: 'failed', detail: safeMessage(error) })
          } else if (!data.user) {
            add({ id: 'auth-service', label: 'Supabase authentication service', status: 'warning', detail: 'The Auth service responded, but no signed-in user is available. Sign in again to run administrator database checks.' })
          } else {
            authenticatedUserId = data.user.id
            add({ id: 'auth-service', label: 'Supabase authentication service', status: 'passed', detail: 'The Auth service verified the current signed-in user.' })
          }
        } catch (error) {
          add({ id: 'auth-service', label: 'Supabase authentication service', status: 'failed', detail: safeMessage(error) })
        }

        if (authenticatedUserId) {
          try {
            const { error } = await supabase.rpc('admin_get_dashboard')
            add({
              id: 'database-rpc',
              label: 'Protected database RPC',
              status: error ? 'failed' : 'passed',
              detail: error ? safeMessage(error) : 'The protected administrator dashboard RPC responded successfully.',
            })
          } catch (error) {
            add({ id: 'database-rpc', label: 'Protected database RPC', status: 'failed', detail: safeMessage(error) })
          }
        } else {
          add({ id: 'database-rpc', label: 'Protected database RPC', status: 'warning', detail: 'Not tested because there is no verified signed-in user. A missing session is not a database failure.' })
        }
      }

      add({
        id: 'provider-scope',
        label: 'External provider checks',
        status: 'warning',
        detail: 'LiveKit, PayPal, Render and Android are not probed from this browser check. Use their dedicated Admin Centre controls and CI workflows; no credentials are exposed here.',
      })

      const checkedAt = new Date().toISOString()
      setChecks(results.map(result => ({ ...result, checkedAt })))
      setLastRun(checkedAt)
      const failed = results.filter(result => result.status === 'failed').length
      const warnings = results.filter(result => result.status === 'warning').length
      setSummary(failed
        ? `${failed} check(s) failed. Review the evidence and recommended next steps.`
        : warnings
          ? 'No tested check failed. Some checks were skipped or require a separate provider verification.'
          : 'All checks passed.')
    } finally {
      setRunning(false)
    }
  }

  function exportReport() {
    const report = {
      product: 'Tikora',
      reportType: 'Admin Centre diagnostics',
      generatedAt: new Date().toISOString(),
      lastRun,
      summary,
      checks: checks.map(({ id, label, status, detail, checkedAt }) => ({ id, label, status, detail, checkedAt })),
    }
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `tikora-diagnostics-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const failed = checks.filter(check => check.status === 'failed').length
  const passed = checks.filter(check => check.status === 'passed').length
  const warnings = checks.filter(check => check.status === 'warning').length

  return <section className="diagnostics-centre">
    <header className="diagnostics-heading">
      <div><span className="diagnostics-eyebrow">PLATFORM HEALTH</span><h2>System Health & Diagnostics</h2>
        <p>Run safe, read-only checks and export a sanitized report to speed up troubleshooting.</p></div>
      <div className="diagnostics-actions">
        <button type="button" onClick={() => void runDiagnostics()} disabled={running}>{running ? 'Checking…' : 'Run diagnostics'}</button>
        <button type="button" className="secondary" onClick={exportReport} disabled={!checks.length}>Export report</button>
      </div>
    </header>
    <div className="diagnostics-summary" role="status">{summary}</div>
    <div className="diagnostics-stats">
      <article><strong>{passed}</strong><span>Passed</span></article>
      <article><strong>{failed}</strong><span>Failed</span></article>
      <article><strong>{warnings}</strong><span>Not tested / warnings</span></article>
    </div>
    {lastRun && <p className="diagnostics-last-run">Last checked: {new Date(lastRun).toLocaleString()}</p>}
    <div className="diagnostics-list">
      {checks.map(check => <article className="diagnostics-check" key={check.id}>
        <div className="diagnostics-check-top"><strong>{check.label}</strong><span className={`diagnostics-status ${check.status}`}>{check.status}</span></div>
        <p>{check.detail}</p><small>{new Date(check.checkedAt).toLocaleTimeString()}</small>
      </article>)}
      {!checks.length && <div className="diagnostics-empty">No diagnostic results yet. Run diagnostics to begin.</div>}
    </div>
    <aside className="diagnostics-safety"><strong>Safety boundaries</strong><p>These checks do not restart services, change settings, modify database records, alter permissions, or perform payment operations. A failed check is based on an attempted operation and its returned error; skipped checks are reported as warnings. Use the dedicated provider controls and approved deployment workflow for changes requiring elevated access.</p></aside>
  </section>
}
