import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import './render-control-centre.css'

type Section = 'overview' | 'services' | 'deployments' | 'configuration' | 'domains' | 'datastores' | 'projects' | 'monitoring' | 'activity'
type ApiResult = { ok?: boolean; code?: string; error?: string; data?: unknown }
type RenderService = {
  id: string; name: string; type: string; suspended?: string; suspenders?: string[]
  dashboardUrl?: string; updatedAt?: string; branch?: string; autoDeployTrigger?: string
  serviceDetails?: { url?: string; [key: string]: unknown }
}
type Deploy = { id: string; status?: string; trigger?: string; createdAt?: string; startedAt?: string; finishedAt?: string; commit?: { message?: string; id?: string } }
type EnvironmentVariable = { key: string; valueConfigured: boolean }
type Domain = { id: string; name: string; verificationStatus?: string; domainType?: string }
type RenderProject = { id: string; name: string; environmentIds?: string[]; createdAt?: string }
type Resource = { id: string; name: string; status?: string; plan?: string; region?: string; dashboardUrl?: string; suspended?: string }
type EnvironmentGroup = { id: string; name: string; variableKeys?: EnvironmentVariable[]; secretFileNames?: string[]; serviceLinks?: Array<{ id: string; name: string }> }
type ServiceEvent = { id: string; timestamp?: string; type?: string; details?: Record<string, unknown> }
type LogEntry = { id: string; timestamp?: string; message?: string; labels?: Array<{ name: string; value: string }> }

const sections: { id: Section; label: string; detail: string }[] = [
  { id: 'overview', label: 'Overview', detail: 'Workspace health and infrastructure summary' },
  { id: 'services', label: 'Services', detail: 'Web, private, static, worker and cron services' },
  { id: 'deployments', label: 'Deployments', detail: 'Builds, deploy history and deployment controls' },
  { id: 'configuration', label: 'Configuration', detail: 'Environment variables, groups and service policies' },
  { id: 'domains', label: 'Domains', detail: 'Custom domains and verification state' },
  { id: 'datastores', label: 'Datastores', detail: 'Render Postgres and Key Value resources' },
  { id: 'projects', label: 'Projects & Blueprints', detail: 'Projects, environments, Blueprints and workflows' },
  { id: 'monitoring', label: 'Monitoring', detail: 'CPU, memory and runtime logs' },
  { id: 'activity', label: 'Activity', detail: 'Service events and workspace audit records' },
]
function formatDate(value?: string) {
  if (!value) return '—'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString()
}
function listFrom<T>(value: unknown, key: string): T[] {
  if (Array.isArray(value)) return value as T[]
  if (value && typeof value === 'object') {
    const items = (value as Record<string, unknown>)[key]
    return Array.isArray(items) ? items as T[] : []
  }
  return []
}
function dashboardLink(value?: string) {
  return value && /^https:\/\/dashboard\.render\.com\//.test(value) ? value : 'https://dashboard.render.com/'
}

export default function RenderControlCentre({ onOpenSupabase }: { onOpenSupabase?: () => void }) {
  const [section, setSection] = useState<Section>('overview')
  const [connection, setConnection] = useState<{ configured: boolean; connected: boolean; workspaceConfigured?: boolean } | null>(null)
  const [services, setServices] = useState<RenderService[]>([])
  const [postgres, setPostgres] = useState<Resource[]>([])
  const [keyValues, setKeyValues] = useState<Resource[]>([])
  const [envGroups, setEnvGroups] = useState<EnvironmentGroup[]>([])
  const [projects, setProjects] = useState<RenderProject[]>([])
  const [blueprints, setBlueprints] = useState<Record<string, unknown>[]>([])
  const [workflows, setWorkflows] = useState<Record<string, unknown>[]>([])
  const [selectedServiceId, setSelectedServiceId] = useState('')
  const [serviceDetail, setServiceDetail] = useState<RenderService | null>(null)
  const [deploys, setDeploys] = useState<Deploy[]>([])
  const [variables, setVariables] = useState<EnvironmentVariable[]>([])
  const [domains, setDomains] = useState<Domain[]>([])
  const [events, setEvents] = useState<ServiceEvent[]>([])
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [metrics, setMetrics] = useState<{ cpu?: unknown; memory?: unknown } | null>(null)
  const [audit, setAudit] = useState<unknown>(null)
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [environments, setEnvironments] = useState<Record<string, unknown>[]>([])
  const [envName, setEnvName] = useState('')
  const [envValue, setEnvValue] = useState('')
  const [envGroupId, setEnvGroupId] = useState('')
  const [domainName, setDomainName] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const call = useCallback(async (action: string, payload: Record<string, unknown> = {}) => {
    if (!supabase) throw new Error('Tikora Supabase connection is unavailable.')
    const { data, error: invokeError } = await supabase.functions.invoke('render-admin-control', { body: { action, payload } })
    if (invokeError) throw new Error(invokeError.message)
    const response = data as ApiResult | null
    if (!response?.ok) throw new Error(response?.error || 'Render administration request failed.')
    return response.data
  }, [])

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const health = await call('health') as { configured: boolean; connected: boolean; workspaceConfigured?: boolean }
      setConnection(health)
      if (!health.configured || !health.connected) {
        setServices([]); setPostgres([]); setKeyValues([]); setEnvGroups([])
        setProjects([]); setBlueprints([]); setWorkflows([])
        setLoading(false)
        return
      }
      const jobs = await Promise.allSettled([
        call('list_services'), call('list_postgres'), call('list_key_value'),
        call('list_env_groups'), call('list_projects'), call('list_blueprints'), call('list_workflows'),
      ])
      const failures: string[] = []
      const setters = [
        (v: unknown) => setServices(listFrom<RenderService>((v as { items?: unknown })?.items, 'items')),
        (v: unknown) => setPostgres(listFrom<Resource>((v as { items?: unknown })?.items, 'items')),
        (v: unknown) => setKeyValues(listFrom<Resource>((v as { items?: unknown })?.items, 'items')),
        (v: unknown) => setEnvGroups(listFrom<EnvironmentGroup>((v as { items?: unknown })?.items, 'items')),
        (v: unknown) => setProjects(listFrom<RenderProject>((v as { items?: unknown })?.items, 'items')),
        (v: unknown) => setBlueprints(listFrom<Record<string, unknown>>((v as { items?: unknown })?.items, 'items')),
        (v: unknown) => setWorkflows(listFrom<Record<string, unknown>>((v as { items?: unknown })?.items, 'items')),
      ]
      jobs.forEach((job, index) => {
        if (job.status === 'fulfilled') setters[index](job.value)
        else failures.push(job.reason instanceof Error ? job.reason.message : 'Some Render resources could not be loaded.')
      })
      setError(failures.join(' · '))
      if (!selectedServiceId && jobs[0].status === 'fulfilled') {
        const first = listFrom<RenderService>((jobs[0].value as { items?: unknown })?.items, 'items')[0]
        if (first) setSelectedServiceId(first.id)
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Render connection failed.'
      setError(message)
      setConnection({ configured: false, connected: false })
    } finally {
      setLoading(false)
    }
  }, [call, selectedServiceId])

  const loadService = useCallback(async (id: string) => {
    if (!id) return
    setBusy('service')
    setError('')
    try {
      const jobs = await Promise.allSettled([
        call('get_service', { serviceId: id }), call('list_deploys', { serviceId: id }),
        call('list_env_vars', { serviceId: id }), call('list_custom_domains', { serviceId: id }),
        call('list_service_events', { serviceId: id }),
      ])
      if (jobs[0].status === 'fulfilled') setServiceDetail(jobs[0].value as RenderService)
      else throw jobs[0].reason
      if (jobs[1].status === 'fulfilled') setDeploys(listFrom<Deploy>((jobs[1].value as { items?: unknown })?.items, 'items'))
      if (jobs[2].status === 'fulfilled') setVariables(listFrom<EnvironmentVariable>((jobs[2].value as { items?: unknown })?.items, 'items'))
      if (jobs[3].status === 'fulfilled') setDomains(listFrom<Domain>((jobs[3].value as { items?: unknown })?.items, 'items'))
      if (jobs[4].status === 'fulfilled') setEvents(listFrom<ServiceEvent>((jobs[4].value as { items?: unknown })?.items, 'items'))
      const optionalErrors = jobs.slice(1).filter(job => job.status === 'rejected')
      if (optionalErrors.length) setError('Some service detail panels are unavailable. Check the Render API key permissions.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The selected Render service could not be loaded.')
    } finally {
      setBusy('')
    }
  }, [call])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => { if (selectedServiceId && connection?.connected) void loadService(selectedServiceId) }, [selectedServiceId, connection?.connected, loadService])

  async function run(key: string, action: string, payload: Record<string, unknown>, success: string) {
    setBusy(key); setError(''); setNotice('')
    try {
      await call(action, payload)
      setNotice(success)
      await refresh()
      if (selectedServiceId) await loadService(selectedServiceId)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The Render operation failed.')
    } finally {
      setBusy('')
    }
  }

  async function saveVariable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedServiceId || !envName.trim()) return
    await run('env', 'set_env_var', {
      serviceId: selectedServiceId, key: envName.trim(), value: envValue,
      deployNow: (event.currentTarget.elements.namedItem('deployNow') as HTMLInputElement | null)?.checked === true,
    }, 'Environment variable saved. Its value is not returned to the browser.')
    setEnvName(''); setEnvValue('')
  }

  async function saveGroupVariable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!envGroupId || !envName.trim()) return
    await run('env-group', 'set_env_group_var', { groupId: envGroupId, key: envName.trim(), value: envValue }, 'Environment group variable saved.')
    setEnvName(''); setEnvValue('')
  }

  async function addDomain(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedServiceId || !domainName.trim()) return
    await run('domain', 'add_custom_domain', { serviceId: selectedServiceId, name: domainName.trim() }, 'Custom domain added. Complete the DNS steps shown in Render.')
    setDomainName('')
  }

  async function showMonitoring() {
    if (!selectedServiceId) return
    setBusy('monitoring'); setError('')
    const [metricResult, logResult] = await Promise.allSettled([
      call('get_metrics', { resourceId: selectedServiceId }),
      call('list_logs', { resourceId: selectedServiceId }),
    ])
    if (metricResult.status === 'fulfilled') setMetrics(metricResult.value as { cpu?: unknown; memory?: unknown })
    else setError(metricResult.reason instanceof Error ? metricResult.reason.message : 'Metrics are unavailable.')
    if (logResult.status === 'fulfilled') setLogs(listFrom<LogEntry>((logResult.value as { logs?: unknown })?.logs, 'logs'))
    else setError(current => current ? current + ' · Logs unavailable: ' + (logResult.reason instanceof Error ? logResult.reason.message : 'unknown error') : 'Logs unavailable: ' + (logResult.reason instanceof Error ? logResult.reason.message : 'unknown error'))
    setBusy('')
  }

  useEffect(() => { if (section === 'monitoring' && selectedServiceId && connection?.connected) void showMonitoring() }, [section, selectedServiceId, connection?.connected])

  async function loadProjectEnvironments(projectId: string) {
    setSelectedProjectId(projectId)
    setEnvironments([])
    if (!projectId) return
    try {
      const result = await call('list_environments', { projectId }) as { items?: unknown }
      setEnvironments(listFrom<Record<string, unknown>>(result?.items, 'items'))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Project environments could not be loaded.')
    }
  }

  async function loadAudit() {
    try { setAudit(await call('list_audit_logs')) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Workspace audit records are unavailable.') }
  }

  useEffect(() => { if (section === 'activity' && connection?.connected) void loadAudit() }, [section, connection?.connected])

  const selectedService = services.find(service => service.id === selectedServiceId) ?? serviceDetail
  const baseUrl = dashboardLink(serviceDetail?.dashboardUrl || selectedService?.dashboardUrl)

  return <section className="rcc">
    <header className="rcc-header">
      <div><div className="rcc-eyebrow">CLOUD HOSTING & INFRASTRUCTURE · SUPER ADMIN ONLY</div><h2>Render Control Centre</h2><p>Manage Tikora's Render workspace, service lifecycle, deploys, configuration and runtime operations.</p></div>
      <div className={'rcc-connection ' + (connection?.connected ? 'good' : 'warning')}><span />{connection?.connected ? 'Connected to Render' : connection?.configured ? 'Connection failed' : 'API key required'}</div>
    </header>
    <div className="rcc-toolbar">
      <div><strong>Render workspace</strong><small>All requests run through a workspace-scoped server key. Credentials never enter the Tikora browser.</small></div>
      <div className="rcc-toolbar-actions"><button type="button" onClick={() => void refresh()} disabled={loading || Boolean(busy)}>↻ Refresh</button><a href="https://dashboard.render.com/" target="_blank" rel="noreferrer">Open Render Dashboard ↗</a></div>
    </div>
    {error && <div className="rcc-alert error" role="alert">{error}</div>}
    {notice && <div className="rcc-alert success" role="status">{notice}</div>}
    {connection?.connected && !connection.workspaceConfigured && <div className="rcc-alert error" role="status">Add the confirmed workspace ID as <code>RENDER_WORKSPACE_ID</code> in Supabase Edge Function secrets to enable logs and workspace audit queries.</div>}
    {!connection?.configured && <div className="rcc-callout">
      <strong>Connect Render to Tikora securely</strong>
      <p>Create an API key in Render Account Settings, restrict it to Tikora's confirmed workspace, and grant only the read/write permissions required for the controls you intend to use. The key is displayed once by Render.</p>
      <ol>
        <li>Open <a href="https://dashboard.render.com/u/settings#api-keys" target="_blank" rel="noreferrer">Render API keys</a> and create a workspace-scoped key.</li>
        <li>Open <a href="https://supabase.com/dashboard/project/wqakxkumflxptmhwktoz/settings/functions" target="_blank" rel="noreferrer">Tikora Supabase Edge Function secrets</a>.</li>
        <li>Add <code>RENDER_API_KEY</code> and <code>RENDER_WORKSPACE_ID</code> as server-side secrets. Never add them to a VITE_ variable or browser field.</li>
        <li>Return to this panel and refresh. If needed, add the optional RENDER_AUDIT_API_KEY secret for organization audit records.</li>
      </ol>
    </div>}
    <div className="rcc-boundary">
      <div><strong>Authentication, members, email and object storage</strong><p>Render hosts Tikora's application and infrastructure. Tikora sign-in providers, Auth users, SMTP/email templates, Supabase Storage buckets and database security are managed by the Supabase project.</p></div>
      {onOpenSupabase && <button type="button" onClick={onOpenSupabase}>Open Supabase Control Centre ↗</button>}
    </div>
    <nav className="rcc-nav" aria-label="Render controls">
      {sections.map(item => <button type="button" key={item.id} className={section === item.id ? 'active' : ''} onClick={() => setSection(item.id)}><strong>{item.label}</strong><small>{item.detail}</small></button>)}
    </nav>
    {loading && <div className="rcc-muted">Loading Render workspace resources…</div>}
    {section === 'overview' && <div className="rcc-content">
      <div className="rcc-stats">
        <article><span>Services</span><strong>{services.length}</strong></article>
        <article><span>Postgres databases</span><strong>{postgres.length}</strong></article>
        <article><span>Key Value stores</span><strong>{keyValues.length}</strong></article>
        <article><span>Environment groups</span><strong>{envGroups.length}</strong></article>
        <article><span>Projects</span><strong>{projects.length}</strong></article>
        <article><span>Blueprints</span><strong>{blueprints.length}</strong></article>
        <article><span>Workflows</span><strong>{workflows.length}</strong></article>
        <article><span>Selected service</span><strong>{selectedService ? '1' : '0'}</strong></article>
      </div>
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Infrastructure inventory</h3><p>Current resources returned by Render for the connected workspace.</p></div></div>
        <div className="rcc-list">{services.slice(0,8).map(service => <article className="rcc-row" key={service.id}><div><strong>{service.name}</strong><small>{service.type.replace(/_/g,' ')} · {service.id} · {service.suspended || 'status unknown'}</small></div><button type="button" onClick={() => { setSelectedServiceId(service.id); setSection('services') }}>Manage</button></article>)}{!services.length && <p className="rcc-muted">No Render services were returned.</p>}</div>
      </section>
    </div>}
    {section === 'services' && <div className="rcc-grid">
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Services</h3><p>Web services, static sites, private services, workers and cron jobs.</p></div><span>{services.length}</span></div>
        <div className="rcc-list">{services.map(service => <article className={'rcc-row ' + (service.id === selectedServiceId ? 'selected' : '')} key={service.id}>
          <div><strong>{service.name}</strong><small>{service.type.replace(/_/g,' ')} · {service.id}</small><small>{service.suspended === 'suspended' ? 'Suspended' : 'Running / available'}</small></div>
          <div className="rcc-actions"><button type="button" onClick={() => setSelectedServiceId(service.id)}>Inspect</button><a href={dashboardLink(service.dashboardUrl)} target="_blank" rel="noreferrer">Dashboard</a></div>
        </article>)}{!services.length && <p className="rcc-muted">No services found.</p>}</div>
      </section>
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>{serviceDetail?.name || 'Service controls'}</h3><p>{serviceDetail?.id || 'Choose a service to inspect and manage.'}</p></div></div>
        {serviceDetail && <>
          <div className="rcc-facts"><span>Type<strong>{serviceDetail.type}</strong></span><span>Region<strong>{String((serviceDetail.serviceDetails as Record<string, unknown> | undefined)?.region || '—')}</strong></span><span>Branch<strong>{serviceDetail.branch || '—'}</strong></span><span>Updated<strong>{formatDate(serviceDetail.updatedAt)}</strong></span></div>
          <div className="rcc-actions"><button type="button" disabled={Boolean(busy)} onClick={() => { if (window.confirm('Trigger a new deployment for ' + serviceDetail.name + '?')) void run('deploy','trigger_deploy',{serviceId:serviceDetail.id},'Deployment request submitted to Render.') }}>Deploy latest</button>
            {serviceDetail.suspended === 'suspended'
              ? <button type="button" disabled={Boolean(busy)} onClick={() => { if (window.confirm('Resume ' + serviceDetail.name + '? Render may deploy the latest commit and bring the service back online.')) void run('resume','resume_service',{serviceId:serviceDetail.id},'Resume request submitted to Render.') }}>Enable / resume</button>
              : <button type="button" className="danger" disabled={Boolean(busy)} onClick={() => { if (window.confirm('Suspend ' + serviceDetail.name + '? This causes downtime and stops the service from serving traffic.')) void run('suspend','suspend_service',{serviceId:serviceDetail.id},'Suspend request submitted to Render.') }}>Disable / suspend</button>}
            <a href={baseUrl} target="_blank" rel="noreferrer">Open service dashboard ↗</a>
          </div>
          <p className="rcc-muted">Render suspensions are service-level operations. They do not stop connected Postgres or Key Value datastores.</p>
        </>}
      </section>
    </div>}
    {section === 'deployments' && <div className="rcc-content">
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Deployment history</h3><p>{serviceDetail?.name || 'Select a service from Services to see deployments.'}</p></div>{serviceDetail && <button type="button" disabled={Boolean(busy)} onClick={() => void loadService(serviceDetail.id)}>Refresh deployments</button>}</div>
        {serviceDetail && <div className="rcc-actions"><button type="button" disabled={Boolean(busy)} onClick={() => { if (window.confirm('Deploy the latest commit to ' + serviceDetail.name + '?')) void run('deploy','trigger_deploy',{serviceId:serviceDetail.id},'Deployment queued.') }}>Deploy latest commit</button><button type="button" disabled={Boolean(busy)} onClick={() => { if (window.confirm('Deploy ' + serviceDetail.name + ' with a cleared build cache? This can increase build time.')) void run('deploy-cache','trigger_deploy',{serviceId:serviceDetail.id,clearCache:true},'Clean-cache deployment queued.') }}>Deploy with clear build cache</button></div>}
        <div className="rcc-list">{deploys.map(deploy => <article className="rcc-row" key={deploy.id}><div><strong>{deploy.status || 'Unknown status'}</strong><small>{deploy.id} · {deploy.trigger || '—'} · {formatDate(deploy.createdAt)}</small><small>{deploy.commit?.message || deploy.commit?.id || 'No commit description'}</small></div><span className="rcc-status">{deploy.status || 'unknown'}</span></article>)}{serviceDetail && !deploys.length && <p className="rcc-muted">No deployments returned for this service.</p>}</div>
      </section>
    </div>}
    {section === 'configuration' && <div className="rcc-content">
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Service environment variables</h3><p>Only variable names and configured status are displayed. Values are never read back.</p></div>{serviceDetail && <button type="button" onClick={() => void loadService(serviceDetail.id)}>Refresh</button>}</div>
        <div className="rcc-list">{variables.map(variable => <article className="rcc-row" key={variable.key}><div><strong>{variable.key}</strong><small>{variable.valueConfigured ? 'Value configured · hidden' : 'Empty or not set'}</small></div><button type="button" className="danger" disabled={Boolean(busy)} onClick={() => { if (window.confirm('Delete environment variable ' + variable.key + '? This may break the service on its next deploy.')) void run('delete-env','delete_env_var',{serviceId:selectedServiceId,key:variable.key,confirmKey:variable.key},'Environment variable deleted.') }}>Delete</button></article>)}{!variables.length && <p className="rcc-muted">Select a service to load its direct environment variables.</p>}</div>
        {serviceDetail && <form className="rcc-form" onSubmit={saveVariable}><h4>Add or update a variable</h4><label>Variable name<input required value={envName} onChange={event=>setEnvName(event.target.value)} placeholder="EXAMPLE_SETTING" /></label><label>New value<input required type="password" autoComplete="new-password" value={envValue} onChange={event=>setEnvValue(event.target.value)} placeholder="Value is sent securely and never displayed again" /></label><label className="rcc-checkbox"><input type="checkbox" name="deployNow" />Deploy service immediately after saving</label><button type="submit" disabled={Boolean(busy)||!envName.trim()||!envValue}>Save variable</button></form>}
      </section>
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Service deployment policy</h3><p>Control automatic deployments and deployment failure notifications.</p></div></div>
        {serviceDetail && <div className="rcc-settings"><label>Automatic deployment<select value={serviceDetail.autoDeployTrigger || 'commit'} onChange={event=>void run('service-settings','update_service_settings',{serviceId:serviceDetail.id,autoDeployTrigger:event.target.value},'Automatic deployment policy updated.') }><option value="commit">Deploy on every commit</option><option value="checksPass">Deploy after CI checks pass</option><option value="off">Disabled — manual deploy only</option></select></label><label>Failure notifications<select value={String((serviceDetail as unknown as Record<string,unknown>).notifyOnFail || 'default')} onChange={event=>void run('service-settings','update_service_settings',{serviceId:serviceDetail.id,notifyOnFail:event.target.value},'Deployment notification setting updated.') }><option value="default">Workspace default</option><option value="notify">Notify</option><option value="ignore">Ignore failures</option></select></label></div>}
      </section>
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Environment groups</h3><p>Shared variable groups linked to multiple services.</p></div><span>{envGroups.length}</span></div>
        <div className="rcc-list">{envGroups.map(group=><article className="rcc-row" key={group.id}><div><strong>{group.name}</strong><small>{group.variableKeys?.length || 0} variables · {group.secretFileNames?.length || 0} secret files · {group.serviceLinks?.length || 0} linked services</small><small>{(group.variableKeys || []).map(v=>v.key).filter(Boolean).join(', ')}</small></div><button type="button" onClick={()=>setEnvGroupId(group.id)}>Select group</button></article>)}</div>
        {envGroupId && <form className="rcc-form" onSubmit={saveGroupVariable}><h4>Set an environment group variable</h4><p>Selected: {envGroups.find(group=>group.id===envGroupId)?.name || envGroupId}</p><label>Variable name<input required value={envName} onChange={event=>setEnvName(event.target.value)} /></label><label>New value<input required type="password" autoComplete="new-password" value={envValue} onChange={event=>setEnvValue(event.target.value)} /></label><button type="submit" disabled={Boolean(busy)||!envName.trim()||!envValue}>Save group variable</button></form>}
      </section>
    </div>}
    {section === 'domains' && <div className="rcc-content">
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Custom domains</h3><p>{serviceDetail?.name || 'Choose a service in Services to manage its custom domains.'}</p></div></div>
        {serviceDetail && <form className="rcc-form rcc-inline-form" onSubmit={addDomain}><label>Domain name<input required value={domainName} onChange={event=>setDomainName(event.target.value)} placeholder="www.example.com" /></label><button type="submit" disabled={Boolean(busy)||!domainName.trim()}>Add domain</button></form>}
        <div className="rcc-list">{domains.map(domain=><article className="rcc-row" key={domain.id}><div><strong>{domain.name}</strong><small>{domain.verificationStatus || 'Verification status unavailable'} · {domain.domainType || 'domain'} · {domain.id}</small></div><button type="button" className="danger" disabled={Boolean(busy)} onClick={()=>{const confirmation=window.prompt('Type the exact domain name or ID to delete ' + domain.name + ':');if(confirmation===domain.name||confirmation===domain.id)void run('domain-delete','delete_custom_domain',{serviceId:selectedServiceId,domainId:confirmation,confirmDomain:confirmation},'Custom domain removed.') }}>Remove</button></article>)}{serviceDetail && !domains.length && <p className="rcc-muted">No custom domains are attached to this service.</p>}</div>
        <p className="rcc-muted">Adding a domain does not configure DNS. Complete the DNS records in your domain provider and verify the domain in Render.</p>
      </section>
    </div>}
    {section === 'datastores' && <div className="rcc-grid">
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Render Postgres</h3><p>Managed PostgreSQL instances, plans and status.</p></div><span>{postgres.length}</span></div><div className="rcc-list">{postgres.map(db=><article className="rcc-row" key={db.id}><div><strong>{db.name || db.id}</strong><small>{db.id} · {db.status || db.suspended || 'status unavailable'} · {db.plan || 'plan unavailable'}</small><small>{db.region || 'Region unavailable'}</small></div><a href="https://dashboard.render.com/" target="_blank" rel="noreferrer">Manage in Render ↗</a></article>)}{!postgres.length&&<p className="rcc-muted">No Postgres instances returned.</p>}</div></section>
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Render Key Value</h3><p>Managed Redis-compatible Key Value instances.</p></div><span>{keyValues.length}</span></div><div className="rcc-list">{keyValues.map(kv=><article className="rcc-row" key={kv.id}><div><strong>{kv.name || kv.id}</strong><small>{kv.id} · {kv.status || 'status unavailable'} · {kv.plan || 'plan unavailable'}</small><small>{kv.region || 'Region unavailable'}</small></div><a href="https://dashboard.render.com/" target="_blank" rel="noreferrer">Manage in Render ↗</a></article>)}{!keyValues.length&&<p className="rcc-muted">No Key Value instances returned.</p>}</div></section>
    </div>}
    {section === 'projects' && <div className="rcc-grid">
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Projects & environments</h3><p>Organize production and non-production Render resources.</p></div><span>{projects.length}</span></div><div className="rcc-list">{projects.map(project=><article className="rcc-row" key={project.id}><div><strong>{project.name}</strong><small>{project.id} · {project.environmentIds?.length || 0} environments</small></div><button type="button" onClick={()=>void loadProjectEnvironments(project.id)}>Inspect environments</button></article>)}</div>
        {selectedProjectId && <div className="rcc-list"><h4>Environments for {projects.find(p=>p.id===selectedProjectId)?.name}</h4>{environments.map((environment,index)=><article className="rcc-row" key={String(environment.id||index)}><div><strong>{String(environment.name||environment.id)}</strong><small>{String(environment.protectedStatus||'unprotected')} · {String(environment.id||'')}</small></div></article>)}</div>}
      </section>
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Blueprints</h3><p>Infrastructure-as-code definitions and sync state.</p></div><span>{blueprints.length}</span></div><div className="rcc-list">{blueprints.map(item=><article className="rcc-row" key={String(item.id)}><div><strong>{String(item.name||item.id)}</strong><small>{String(item.status||'')} · {String(item.repo||'')} · {String(item.branch||'')} · {String(item.path||'render.yaml')}</small></div><a href="https://dashboard.render.com/" target="_blank" rel="noreferrer">Open ↗</a></article>)}</div>
        <div className="rcc-panel-heading"><div><h3>Workflows</h3><p>Render Workflow resources available to this API key.</p></div><span>{workflows.length}</span></div><div className="rcc-list">{workflows.map(item=><article className="rcc-row" key={String(item.id)}><div><strong>{String(item.name||item.id)}</strong><small>{String(item.id)} · {String(item.region||'')} · {String(item.autoDeployTrigger||'')}</small></div></article>)}{!workflows.length&&<p className="rcc-muted">No workflows returned.</p>}</div>
      </section>
    </div>}
    {section === 'monitoring' && <div className="rcc-content">
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Runtime monitoring</h3><p>{serviceDetail?.name || 'Select a service in Services to monitor.'} · CPU and memory usage over the last six hours.</p></div><button type="button" disabled={!selectedServiceId||Boolean(busy)} onClick={()=>void showMonitoring()}>Refresh metrics & logs</button></div>
        <div className="rcc-grid"><article className="rcc-subpanel"><h4>CPU metrics</h4><pre>{metrics?.cpu ? JSON.stringify(metrics.cpu,null,2) : 'No CPU data loaded.'}</pre></article><article className="rcc-subpanel"><h4>Memory metrics</h4><pre>{metrics?.memory ? JSON.stringify(metrics.memory,null,2) : 'No memory data loaded.'}</pre></article></div>
        <h4>Recent service logs</h4><div className="rcc-logs">{logs.map(log=><article key={log.id}><time>{formatDate(log.timestamp)}</time><span>{log.message}</span></article>)}{!logs.length&&<p className="rcc-muted">No log entries loaded. Confirm Render log read permission and workspace ID.</p>}</div>
      </section>
    </div>}
    {section === 'activity' && <div className="rcc-content">
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Service events</h3><p>{serviceDetail?.name || 'Select a service to inspect recent builds, deployments and runtime events.'}</p></div><button type="button" disabled={!serviceDetail||Boolean(busy)} onClick={()=>serviceDetail&&void loadService(serviceDetail.id)}>Refresh</button></div>
        <div className="rcc-list">{events.map(event=><article className="rcc-row" key={event.id}><div><strong>{event.type||'Event'}</strong><small>{formatDate(event.timestamp)} · {event.id}</small><small>{JSON.stringify(event.details||{})}</small></div></article>)}{!events.length&&<p className="rcc-muted">No service events loaded.</p>}</div>
      </section>
      <section className="rcc-panel"><div className="rcc-panel-heading"><div><h3>Render workspace audit logs</h3><p>Requires the workspace audit-log API permission. Organization-wide audit keys are managed by Render organization owners.</p></div><button type="button" disabled={Boolean(busy)} onClick={()=>void loadAudit()}>Load audit records</button></div><pre className="rcc-pre">{audit ? JSON.stringify(audit,null,2) : 'Audit records have not been loaded.'}</pre></section>
    </div>}
    <div className="rcc-footnote">Some Render account-owner actions—billing, membership, API-key lifecycle and organization-wide settings—remain in the Render Dashboard. Resource deletion, database credential disclosure, exports and backups are not exposed as casual toggles here. Use the official dashboard for those protected workflows.</div>
  </section>
}
