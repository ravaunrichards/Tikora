import { useState } from 'react'
import { supabase, isSupabaseConfigured } from './lib/supabase'
import './diagnostics-centre.css'

type CheckStatus = 'passed' | 'failed' | 'warning'
type Check = { id: string; label: string; status: CheckStatus; detail: string; checkedAt: string }
type CheckResult = Omit<Check, 'checkedAt'>
type SystemIncident = { id: string; title: string; severity: string; status: string; latest_message: string; occurrence_count: number; last_seen_at: string }
type RepairPlan = { id: string; title: string; rationale: string; risk_level: string; requires_approval: boolean; approval_status: string; execution_status: string; created_at: string }
type LiveDiagnosticEvent = { id: string; event_key: string; details: Record<string, unknown>; occurred_at: string }
type RepairEvent = { id: string; plan_id: string; event_type: string; notes: string; created_at: string }
type RecoveryService = { id: string; name: string; type: string; suspended: boolean; healthCheck?: { status?: string; message?: string; httpStatus?: number }; latestDeploy: { status: string; createdAt?: string | null } | null; availableRepairs: Array<{ operation: 'resume_service' | 'retry_failed_deployment'; label: string; approvalRequired: boolean }> }
type ProviderHealth = {
  configured?: boolean; connected?: boolean; oauthConnected?: boolean;
  webhookIdConfigured?: boolean; webhookRegistered?: boolean;
  webhookCaptureEventSubscribed?: boolean; checkoutReturnUrlConfigured?: boolean;
  detail?: string;
}

function safeMessage(value: unknown) {
  const message = value instanceof Error ? value.message : String(value ?? 'Unknown error')
  return message
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [redacted]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted token]')
    .replace(/(password|secret|service.role.key|access.token)\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]')
    .slice(0, 240)
}

async function invokeSystemCare(action: 'run' | 'incidents') {
  if (!supabase) throw new Error('Supabase client is not configured.')
  const serviceUrlValue = (import.meta.env.VITE_SYSTEMCARE_URL ?? '').trim()
  const serviceUrl = serviceUrlValue.endsWith('/') ? serviceUrlValue.slice(0, -1) : serviceUrlValue
  const publicKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

  async function getUsableAccessToken(forceRefresh = false): Promise<string> {
    const { data, error } = await supabase!.auth.getSession()
    if (error) throw error
    let session = data.session
    if (!session) throw new Error('Your Tikora session has expired. Sign in again.')
    const expiresAt = Number(session.expires_at ?? 0)
    if (forceRefresh || (expiresAt > 0 && expiresAt * 1000 <= Date.now() + 60_000)) {
      const refreshed = await supabase!.auth.refreshSession()
      if (refreshed.error || !refreshed.data.session) {
        throw new Error('Your Tikora session could not be refreshed. Sign in again.')
      }
      session = refreshed.data.session
    }
    return session.access_token
  }

  if (!serviceUrl) {
    // Supabase's client handles auth headers and refresh for Edge Function calls.
    const { data, error } = await supabase.functions.invoke('system-diagnostics', { body: { action } })
    if (error) throw error
    return data
  }
  if (!publicKey) throw new Error('The public Supabase API key is not configured.')

  async function send(accessToken: string) {
    return fetch(serviceUrl + '/api/diagnostics', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + accessToken,
        apikey: publicKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ action }),
      cache: 'no-store',
    })
  }

  let response = await send(await getUsableAccessToken())
  if (response.status === 401) {
    response = await send(await getUsableAccessToken(true))
  }
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = typeof payload.error === 'string' ? payload.error : 'SystemCare request failed with HTTP ' + response.status + '.'
    if (response.status === 401) throw new Error('Your Tikora session is invalid or expired. Please sign in again.')
    if (response.status === 403) throw new Error(message)
    throw new Error(message)
  }
  return payload
}

export default function DiagnosticsCentre({ canRecover = false }: { canRecover?: boolean } = {}) {
  const [checks, setChecks] = useState<Check[]>([])
  const [running, setRunning] = useState(false)
  const [lastRun, setLastRun] = useState<string | null>(null)
  const [summary, setSummary] = useState('Run diagnostics to inspect the Admin Centre and connected Supabase services.')
  const [systemRunId, setSystemRunId] = useState<string | null>(null)
  const [incidents, setIncidents] = useState<SystemIncident[]>([])
  const [repairPlans, setRepairPlans] = useState<RepairPlan[]>([])
  const [liveEvents, setLiveEvents] = useState<LiveDiagnosticEvent[]>([])
  const [repairEvents, setRepairEvents] = useState<RepairEvent[]>([])
  const [recoveryServices, setRecoveryServices] = useState<RecoveryService[]>([])
  const [recoveryBusy, setRecoveryBusy] = useState(false)
  const [recoveryMessage, setRecoveryMessage] = useState('Inspect Render to find TIKORA services with a specific, supported recovery action.')

  async function inspectRecoveries() {
    if (!supabase || !canRecover) return
    setRecoveryBusy(true)
    setRecoveryMessage('Inspecting TIKORA Render services and latest deployment states…')
    try {
      const { data, error } = await supabase.functions.invoke('system-recovery', { body: { action: 'inspect' } })
      if (error) throw error
      if (!data?.ok) throw new Error(data?.error || 'Recovery inventory could not be loaded.')
      setRecoveryServices((data.services ?? []) as RecoveryService[])
      setRecoveryMessage((data.services?.length ?? 0) + ' TIKORA service(s) inspected. Only individually confirmed suspended services or failed deployments are offered for recovery.')
    } catch (cause) {
      setRecoveryMessage(safeMessage(cause))
    } finally {
      setRecoveryBusy(false)
    }
  }

  async function repairAllEligible() {
    if (!supabase || !canRecover || recoveryBusy) return
    const eligible = recoveryServices.reduce((count, service) => count + service.availableRepairs.length, 0)
    if (!eligible) {
      setRecoveryMessage('No currently eligible Render recovery actions were found. Inspect the service inventory again after a new diagnostic run.')
      return
    }
    const approved = window.confirm('Approve batch recovery for ' + eligible + ' currently eligible TIKORA Render action(s)? Each service will be re-checked immediately before its operation. Only suspended services will be resumed and deployments confirmed failed will be retried. Each operation is recorded separately.')
    if (!approved) return
    setRecoveryBusy(true)
    setRecoveryMessage('Running one-click recovery across currently eligible TIKORA services…')
    try {
      const { data, error } = await supabase.functions.invoke('system-recovery', {
        body: { action: 'execute_all', confirmation: 'RECOVER_ALL' },
      })
      if (error) throw error
      if (!data?.ok) throw new Error(data?.error || 'Batch recovery did not complete.')
      setRecoveryMessage('Batch complete: ' + data.accepted + ' accepted, ' + data.skipped + ' skipped, ' + data.failed + ' failed. Re-run diagnostics and confirm each service health check before declaring recovery complete.' + (data.truncated ? ' The recovery batch was capped at 50 services; inspect and repeat for remaining services.' : ''))
      setRecoveryBusy(false)
      await inspectRecoveries()
      await runDiagnostics()
    } catch (cause) {
      setRecoveryMessage(safeMessage(cause))
    } finally {
      setRecoveryBusy(false)
    }
  }

  async function executeRecovery(service: RecoveryService, operation: 'resume_service' | 'retry_failed_deployment') {
    if (!supabase || !canRecover || recoveryBusy) return
    const label = operation === 'resume_service' ? 'resume this suspended service' : 'retry this failed deployment'
    const approved = window.confirm('Approve recovery for ' + service.name + '?\n\nThis will ' + label + ' on Render. No credentials, database records or user data will be changed. The operation will be recorded in the Admin audit log.')
    if (!approved) return
    setRecoveryBusy(true)
    setRecoveryMessage('Executing approved recovery for ' + service.name + '…')
    try {
      const { data, error } = await supabase.functions.invoke('system-recovery', {
        body: { action: 'execute', serviceId: service.id, operation, confirmation: 'RECOVER' },
      })
      if (error) throw error
      if (!data?.ok) throw new Error(data?.error || 'Render did not accept the recovery operation.')
      setRecoveryMessage(data.verificationNote || 'Recovery request accepted. Run verification after the provider finishes.')
      setRecoveryBusy(false)
      await inspectRecoveries()
      await runDiagnostics()
    } catch (cause) {
      setRecoveryMessage(safeMessage(cause))
    } finally {
      setRecoveryBusy(false)
    }
  }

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

      let authenticatedUserId: string | null = null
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

      if (authenticatedUserId && supabase) {
        const systemCareUrlValue = (import.meta.env.VITE_SYSTEMCARE_URL ?? '').trim()
        const systemCareUrl = systemCareUrlValue.endsWith('/') ? systemCareUrlValue.slice(0, -1) : systemCareUrlValue
        if (systemCareUrl) {
          try {
            const health = await fetch(systemCareUrl + '/health', { cache: 'no-store' })
            const healthData = await health.json().catch(() => ({}))
            add({
              id: 'systemcare-render-service',
              label: 'TIKORA SystemCare · Render service',
              status: health.ok && healthData.status === 'ready' ? 'passed' : 'failed',
              detail: health.ok && healthData.status === 'ready'
                ? 'Dedicated SystemCare gateway is reachable and configured.'
                : 'SystemCare gateway is not ready (HTTP ' + health.status + '). Check its Render environment and deployment.',
            })
          } catch (error) {
            add({ id: 'systemcare-render-service', label: 'TIKORA SystemCare · Render service', status: 'failed', detail: safeMessage(error) })
          }
        } else {
          add({
            id: 'systemcare-render-service',
            label: 'TIKORA SystemCare · Render service',
            status: 'warning',
            detail: 'VITE_SYSTEMCARE_URL is not configured. The legacy Supabase diagnostics route is being used as a compatibility fallback.',
          })
        }
        try {
          const data = await invokeSystemCare('run')
          const central = data as {
            runId?: string
            checks?: Array<{ key: string; component: string; status: string; message: string; severity: string; evidence?: Record<string, unknown> }>
            incidents?: SystemIncident[]
            repairPlans?: RepairPlan[]
          } | null
          if (!central?.runId || !Array.isArray(central.checks)) {
            throw new Error('The centralized diagnostics service returned an incomplete report.')
          }
          setSystemRunId(central.runId)
          for (const result of central.checks) {
            const status: CheckStatus = result.status === 'passed' ? 'passed' : result.status === 'failed' ? 'failed' : 'warning'
            const evidence = result.evidence && Object.keys(result.evidence).length ? ' Evidence: ' + JSON.stringify(result.evidence).slice(0, 320) : ''
            add({
              id: 'system-' + result.key,
              label: 'System · ' + result.component + ' · ' + result.key.replaceAll('_', ' '),
              status,
              detail: result.message + evidence,
            })
          }
          setIncidents(central.incidents ?? [])
          setRepairPlans(central.repairPlans ?? [])
          const ledger = await invokeSystemCare('incidents')
          if (ledger) {
            setIncidents(ledger.incidents ?? [])
            setRepairPlans(ledger.repairPlans ?? [])
            setLiveEvents((ledger.liveEvents ?? []).slice(0, 30))
            setRepairEvents((ledger.repairEvents ?? []).slice(0, 30))
          }
        } catch (error) {
          add({
            id: 'enterprise-system-diagnostics',
            label: 'Enterprise system diagnostic runner',
            status: 'warning',
            detail: safeMessage(error) + ' This check requires the deployed system-diagnostics Edge Function, its database migration and a Super Admin session.',
          })
        }
      }

      if (authenticatedUserId && supabase) {
        try {
          const { data, error } = await supabase.functions.invoke('provider-diagnostics', { body: {} })
          if (error) throw error
          const providers = (data as { providers?: Record<string, {
            configured?: boolean; connected?: boolean; oauthConnected?: boolean;
            webhookIdConfigured?: boolean; webhookRegistered?: boolean;
            webhookCaptureEventSubscribed?: boolean; checkoutReturnUrlConfigured?: boolean;
            detail?: string;
          }> } | null)?.providers
          if (!providers) throw new Error('Provider diagnostics returned an incomplete response.')
          const checks: Array<[string, string, ProviderHealth, boolean]> = [
            ['livekit', 'LiveKit', providers.livekit ?? {}, Boolean(providers.livekit?.connected)],
            ['paypal-sandbox', 'PayPal Sandbox', providers.paypalSandbox ?? {}, Boolean(providers.paypalSandbox?.oauthConnected && providers.paypalSandbox?.webhookRegistered && providers.paypalSandbox?.webhookCaptureEventSubscribed)],
            ['paypal-live', 'PayPal LIVE', providers.paypalLive ?? {}, Boolean(providers.paypalLive?.oauthConnected && providers.paypalLive?.webhookRegistered && providers.paypalLive?.webhookCaptureEventSubscribed)],
            ['render', 'Render', providers.render ?? {}, Boolean(providers.render?.connected)],
          ]
          for (const [id, label, health, connected] of checks) {
            const configured = Boolean(health.configured)
            const status = connected ? 'passed' : configured ? 'failed' : 'warning'
            add({ id: 'provider-' + id, label: 'External provider · ' + label, status, detail: health.detail || (connected ? 'Provider verification succeeded.' : 'Provider verification did not pass.') })
            if (label.startsWith('PayPal')) {
              if (!health.webhookIdConfigured) add({ id: 'provider-' + id + '-webhook-id', label: label + ' webhook ID', status: 'warning', detail: 'The environment-specific webhook ID is not configured.' })
              else if (!health.webhookRegistered) add({ id: 'provider-' + id + '-webhook', label: label + ' webhook registration', status: 'failed', detail: 'The configured webhook ID could not be verified with PayPal.' })
              else if (!health.webhookCaptureEventSubscribed) add({ id: 'provider-' + id + '-event', label: label + ' capture event subscription', status: 'failed', detail: 'PAYMENT.CAPTURE.COMPLETED is not subscribed.' })
              if (!health.checkoutReturnUrlConfigured) add({ id: 'provider-' + id + '-return-url', label: label + ' checkout return URL', status: 'warning', detail: 'The configured Tikora return URL is missing or is not HTTPS.' })
            }
          }
          const android = (data as { android?: { detail?: string } }).android
          add({ id: 'provider-android', label: 'Android delivery', status: 'warning', detail: android?.detail || 'Android delivery is verified separately by GitHub Actions.' })
        } catch (error) {
          add({ id: 'provider-access', label: 'External provider checks', status: 'warning', detail: safeMessage(error) + ' Provider checks require an authenticated Super Admin session and deployed provider-diagnostics Edge Function.' })
        }
      } else {
        add({ id: 'provider-access', label: 'External provider checks', status: 'warning', detail: 'Not tested because no verified signed-in user is available. Sign in as a Super Admin to run provider checks.' })
      }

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
      systemRunId,
      incidents,
      repairPlans,
      recentLiveEvents: liveEvents,
      repairEvents,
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
    <section className="diagnostics-enterprise-ledger" aria-label="System recovery and repair operations">
      <div className="diagnostics-section-heading">
        <h3>System recovery & repair operations</h3>
        <p>Live Render inventory with action-specific safeguards. Every operation requires Super Admin authorization and is recorded.</p>
      </div>
      <div className="diagnostics-recovery-toolbar">
        {canRecover
          ? <>
              <button type="button" onClick={() => void inspectRecoveries()} disabled={recoveryBusy}>{recoveryBusy ? 'Working…' : 'Inspect recovery options'}</button>
              {recoveryServices.some(service => service.availableRepairs.length > 0) && <button type="button" onClick={() => void repairAllEligible()} disabled={recoveryBusy}>{recoveryBusy ? 'Recovering…' : 'Repair all eligible'}</button>}
            </>
          : <span>Super Admin authorization is required to execute recovery operations.</span>}
        <span role="status">{recoveryMessage}</span>
      </div>
      <div className="diagnostics-list">
        {recoveryServices.map(service => <article className="diagnostics-check" key={service.id}>
          <div className="diagnostics-check-top">
            <strong>{service.name}</strong>
            <span className={`diagnostics-status ${service.suspended ? 'warning' : 'passed'}`}>{service.suspended ? 'suspended' : 'not suspended'}</span>
          </div>
          <p>{service.type} · Latest deployment: {service.latestDeploy?.status ?? 'not available'} · Health check: {service.healthCheck?.status ?? 'not tested'}</p>
          {service.healthCheck?.message && <small>{service.healthCheck.message}{service.healthCheck.httpStatus ? ' (HTTP ' + service.healthCheck.httpStatus + ')' : ''}</small>}
          {service.availableRepairs.length
            ? <div className="diagnostics-recovery-actions">
                {service.availableRepairs.map(repair => canRecover
                  ? <button type="button" key={repair.operation} disabled={recoveryBusy} onClick={() => void executeRecovery(service, repair.operation)}>{recoveryBusy ? 'Working…' : repair.label}</button>
                  : <span key={repair.operation}>{repair.label} · Super Admin only</span>)}
              </div>
            : <small>No approved automatic Render repair is indicated by the current service state.</small>}
        </article>)}
        {!recoveryServices.length && <div className="diagnostics-empty">Inspect recovery options to load live TIKORA service states.</div>}
      </div>
      <p className="diagnostics-safety"><strong>Recovery boundaries:</strong> the executor only resumes a service confirmed suspended or retries a deployment confirmed failed. It will not rotate credentials, invent environment values, mutate the database, stop live broadcasts, delete data, or automatically restart every service.</p>
    </section>
    <section className="diagnostics-enterprise-ledger" aria-label="Enterprise incident and repair ledger">
      <div className="diagnostics-section-heading">
        <h3>Incident & repair management</h3>
        <p>{systemRunId ? 'Latest centralized run: ' + systemRunId : 'Centralized incident records appear after a Super Admin diagnostic run.'}</p>
      </div>
      <div className="diagnostics-list">
        <article className="diagnostics-check">
          <div className="diagnostics-check-top"><strong>Open incidents</strong><span className="diagnostics-status">{incidents.length}</span></div>
          {incidents.length
            ? incidents.map(incident => <div key={incident.id} className="diagnostics-ledger-row">
                <strong>{incident.title}</strong>
                <span>{incident.severity} · {incident.status} · {incident.occurrence_count} occurrence(s)</span>
                <p>{incident.latest_message}</p>
                <small>Last seen {new Date(incident.last_seen_at).toLocaleString()}</small>
              </div>)
            : <p>No open incidents are currently recorded by the centralized runner.</p>}
        </article>
        <article className="diagnostics-check">
          <div className="diagnostics-check-top"><strong>Proposed repairs</strong><span className="diagnostics-status">{repairPlans.length}</span></div>
          {repairPlans.length
            ? repairPlans.map(plan => <div key={plan.id} className="diagnostics-ledger-row">
                <strong>{plan.title}</strong>
                <span>{plan.risk_level} risk · {plan.approval_status} · {plan.execution_status}</span>
                <p>{plan.rationale}</p>
                <small>{plan.requires_approval ? 'Explicit approval required.' : 'Approval not required.'} Execute only through a supported, action-specific recovery workflow.</small>
              </div>)
            : <p>No repair proposals are waiting for review.</p>}
        </article>
        <article className="diagnostics-check">
          <div className="diagnostics-check-top"><strong>Repair audit history</strong><span className="diagnostics-status">{repairEvents.length}</span></div>
          {repairEvents.length
            ? repairEvents.slice(0, 12).map(event => <div key={event.id} className="diagnostics-ledger-row">
                <strong>{event.event_type.replaceAll('_', ' ')}</strong>
                <span>{new Date(event.created_at).toLocaleString()}</span>
                <small>{event.notes}</small>
              </div>)
            : <p>No repair plan audit events have been recorded.</p>}
        </article>
        <article className="diagnostics-check">
          <div className="diagnostics-check-top"><strong>Recent Go Live events</strong><span className="diagnostics-status">{liveEvents.length}</span></div>
          {liveEvents.length
            ? liveEvents.slice(0, 12).map(event => <div key={event.id} className="diagnostics-ledger-row">
                <strong>{event.event_key.replaceAll('_', ' ')}</strong>
                <span>{new Date(event.occurred_at).toLocaleString()}</span>
                <small>{typeof event.details?.stage === 'string' ? 'Stage: ' + event.details.stage : ''}{typeof event.details?.disconnectReason === 'string' ? ' · Disconnect: ' + event.details.disconnectReason : ''}</small>
              </div>)
            : <p>Client lifecycle evidence will appear after a signed-in Go Live attempt.</p>}
        </article>
      </div>
      <p className="diagnostics-safety"><strong>Unimplemented repair proposals remain locked.</strong> The live Render recovery panel above executes only the two supported, revalidated operations. Other repair proposals require their own verified and audited executor before they can be run.</p>
    </section>
    <aside className="diagnostics-safety"><strong>Safety boundaries</strong><p>These checks do not restart services, change settings, modify database records, alter permissions, or perform payment operations. A failed check is based on an attempted operation and its returned error; skipped checks are reported as warnings. Use the dedicated provider controls and approved deployment workflow for changes requiring elevated access.</p></aside>
  </section>
}
