import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import './supabase-control-centre.css'

type Section = 'overview' | 'authentication' | 'users' | 'email' | 'storage' | 'database' | 'realtime' | 'functions' | 'secrets' | 'security'
type ControlResult = { ok?: boolean; code?: string; error?: string; data?: unknown }
type SupabaseUser = { admin_role: string | null; id: string; email: string | null; phone: string | null; created_at: string | null; confirmed_at: string | null; last_sign_in_at: string | null; banned_until: string | null; providers: string[]; is_anonymous: boolean }
type Bucket = { id: string; name: string; public: boolean; fileSizeLimit: number | null; allowedMimeTypes: string[] | null; createdAt: string | null }

const projectRef = 'wqakxkumflxptmhwktoz'
const dashboardUrl = `https://supabase.com/dashboard/project/${projectRef}`
const sections: { id: Section; label: string; detail: string }[] = [
  { id: 'overview', label: 'Overview', detail: 'Project status and service readiness' },
  { id: 'authentication', label: 'Authentication', detail: 'Sign-in methods and identity providers' },
  { id: 'users', label: 'Auth users', detail: 'User directory, invitations and access' },
  { id: 'email', label: 'Email & SMTP', detail: 'Outbound email and confirmation settings' },
  { id: 'storage', label: 'Storage', detail: 'Buckets, visibility and upload limits' },
  { id: 'database', label: 'Database', detail: 'Postgres configuration and RLS inventory' },
  { id: 'realtime', label: 'Realtime', detail: 'Realtime service configuration' },
  { id: 'functions', label: 'Edge Functions', detail: 'Serverless functions and deployment state' },
  { id: 'secrets', label: 'Secrets & API keys', detail: 'Secret names and key metadata' },
  { id: 'security', label: 'Security', detail: 'Advisors, network and SSL controls' },
]
const providers = [
  { id: 'google', label: 'Google' }, { id: 'apple', label: 'Apple' },
  { id: 'github', label: 'GitHub' }, { id: 'azure', label: 'Microsoft / Azure' },
  { id: 'discord', label: 'Discord' }, { id: 'facebook', label: 'Facebook' },
  { id: 'gitlab', label: 'GitLab' }, { id: 'kakao', label: 'Kakao' },
  { id: 'keycloak', label: 'Keycloak' }, { id: 'linkedin_oidc', label: 'LinkedIn OIDC' },
  { id: 'notion', label: 'Notion' }, { id: 'slack', label: 'Slack' },
  { id: 'spotify', label: 'Spotify' }, { id: 'twitch', label: 'Twitch' },
  { id: 'twitter', label: 'X / Twitter' },
]
const authSwitches = [
  { key: 'disable_signup', label: 'Disable new registrations', hint: 'Stops new account sign-ups across the project.' },
  { key: 'external_email_enabled', label: 'Email and password sign-in', hint: 'Controls the built-in email identity provider.' },
  { key: 'external_phone_enabled', label: 'Phone sign-in', hint: 'Controls phone-based authentication.' },
  { key: 'external_anonymous_users_enabled', label: 'Anonymous sign-in', hint: 'Allows sessions without a registered identity.' },
  { key: 'mailer_autoconfirm', label: 'Auto-confirm email addresses', hint: 'Skips email confirmation. Disabling is safer for public registration.' },
  { key: 'sms_autoconfirm', label: 'Auto-confirm phone numbers', hint: 'Skips SMS confirmation when phone auth is used.' },
]
const securitySwitches = [
  { key: 'password_hibp_enabled', label: 'Prevent use of leaked passwords', hint: 'Rejects passwords found in known breach data. Requires Supabase Pro plan or above.' },
  { key: 'security_update_password_require_reauthentication', label: 'Require recent sign-in to change password', hint: 'Requires users to have authenticated recently before password changes.' },
  { key: 'security_manual_linking_enabled', label: 'Allow manual identity linking', hint: 'Allows users to link identities manually after authentication.' },
  { key: 'security_captcha_enabled', label: 'Enable CAPTCHA protection', hint: 'Applies CAPTCHA checks where the project has a supported CAPTCHA provider configured.' },
]
const emailTemplates = [
  { label: 'Confirm signup', subject: 'mailer_subjects_confirmation', content: 'mailer_templates_confirmation_content' },
  { label: 'Invite user', subject: 'mailer_subjects_invite', content: 'mailer_templates_invite_content' },
  { label: 'Password recovery', subject: 'mailer_subjects_recovery', content: 'mailer_templates_recovery_content' },
  { label: 'Magic link', subject: 'mailer_subjects_magic_link', content: 'mailer_templates_magic_link_content' },
  { label: 'Email change', subject: 'mailer_subjects_email_change', content: 'mailer_templates_email_change_content' },
  { label: 'Reauthentication', subject: 'mailer_subjects_reauthentication', content: 'mailer_templates_reauthentication_content' },
]
function readable(value: unknown) {
  if (value === null || value === undefined || value === '') return 'Not configured'
  if (typeof value === 'boolean') return value ? 'Enabled' : 'Disabled'
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  return String(value)
}
function date(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString() : '—'
}
function Switch({ checked, disabled, onChange, label }: { checked: boolean; disabled?: boolean; onChange: () => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className={'scc-switch' + (checked ? ' on' : '')} disabled={disabled} onClick={event => { event.preventDefault(); event.stopPropagation(); onChange() }}><span /></button>
}

export default function SupabaseControlCentre() {
  const [section, setSection] = useState<Section>('overview')
  const [data, setData] = useState<Record<string, unknown>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [needsToken, setNeedsToken] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [bucketId, setBucketId] = useState('')
  const [bucketPublic, setBucketPublic] = useState(false)
  const [bucketMimeTypes, setBucketMimeTypes] = useState('')
  const [smtpPass, setSmtpPass] = useState('')
  const [providerIds, setProviderIds] = useState<Record<string, string>>({})
  const [providerSecrets, setProviderSecrets] = useState<Record<string, string>>({})

  const call = useCallback(async (action: string, payload: Record<string, unknown> = {}) => {
    if (!supabase) throw new Error('Supabase is not configured for this Tikora build.')
    const { data: result, error } = await supabase.functions.invoke('tikora-supabase-control', { body: { action, payload } })
    if (error) throw new Error(error.message)
    const response = result as ControlResult | null
    if (!response?.ok) {
      if (response?.code === 'management_api_not_configured') setNeedsToken(true)
      throw new Error(response?.error || 'The Supabase control request failed.')
    }
    return response.data
  }, [])

  const refresh = useCallback(async () => {
    setLoading(true)
    setErrors({})
    const jobs: [string, string][] = [
      ['auth', 'get_auth'], ['users', 'list_users'], ['buckets', 'list_storage_buckets'],
      ['storageConfig', 'get_storage_config'], ['databaseConfig', 'get_database_config'],
      ['databaseInventory', 'database_inventory'], ['realtime', 'get_realtime_config'],
      ['functions', 'list_functions'], ['secrets', 'list_secrets'], ['apiKeys', 'list_api_keys'],
      ['security', 'get_security'],
    ]
    const settled = await Promise.all(jobs.map(async ([key, action]) => {
      try { return { key, value: await call(action) as unknown, error: '' } }
      catch (cause) { return { key, value: undefined, error: cause instanceof Error ? cause.message : 'Request failed.' } }
    }))
    const next: Record<string, unknown> = {}
    const nextErrors: Record<string, string> = {}
    for (const item of settled) {
      if (item.error) nextErrors[item.key] = item.error
      else next[item.key] = item.value
    }
    setData(current => ({ ...current, ...next }))
    setErrors(nextErrors)
    setLoading(false)
  }, [call])

  useEffect(() => { void refresh() }, [refresh])

  const run = async (key: string, action: string, payload: Record<string, unknown> = {}, success = 'Supabase setting updated.') => {
    setBusy(key)
    setNotice('')
    setErrors(current => ({ ...current, action: '' }))
    try {
      await call(action, payload)
      setNotice(success)
      await refresh()
    } catch (cause) {
      setErrors(current => ({ ...current, action: cause instanceof Error ? cause.message : 'The action failed.' }))
    } finally {
      setBusy('')
    }
  }

  const auth = (data.auth && typeof data.auth === 'object' ? data.auth : {}) as Record<string, unknown>
  const storageConfig = (data.storageConfig && typeof data.storageConfig === 'object' ? data.storageConfig : {}) as Record<string, unknown>
  const storageFeatures = (storageConfig.features && typeof storageConfig.features === 'object' ? storageConfig.features : {}) as Record<string, unknown>
  const users = (Array.isArray(data.users) ? data.users : []) as SupabaseUser[]
  const buckets = (Array.isArray(data.buckets) ? data.buckets : []) as Bucket[]
  const functions = Array.isArray(data.functions) ? data.functions as Record<string, unknown>[] : []
  const secrets = Array.isArray(data.secrets) ? data.secrets as Record<string, unknown>[] : []
  const apiKeys = Array.isArray(data.apiKeys) ? data.apiKeys as Record<string, unknown>[] : []
  const filteredUsers = useMemo(() => users.filter(user => {
    const query = userSearch.trim().toLowerCase()
    return !query || (user.email || '').toLowerCase().includes(query) || user.id.toLowerCase().includes(query)
  }), [users, userSearch])
  const hasErrors = Object.values(errors).some(Boolean)

  async function toggleAuth(key: string, current: boolean) {
    await run(key, 'update_auth', { patch: { [key]: !current } }, 'Authentication configuration saved.')
  }

  async function saveProvider(provider: string, enabled: boolean) {
    await run('provider-' + provider, 'update_provider', {
      provider, enabled,
      clientId: providerIds[provider] || '',
      clientSecret: providerSecrets[provider] || '',
    }, 'Identity provider configuration saved.')
    setProviderSecrets(current => ({ ...current, [provider]: '' }))
  }

  async function saveEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const patch: Record<string, unknown> = {}
    for (const key of ['smtp_admin_email', 'smtp_host', 'smtp_user', 'smtp_sender_name']) {
      const value = String(form.get(key) || '').trim()
      if (value) patch[key] = value
    }
    const port = String(form.get('smtp_port') || '').trim()
    if (port) patch.smtp_port = Number(port)
    if (smtpPass) patch.smtp_pass = smtpPass
    await run('smtp', 'update_auth', { patch }, 'SMTP settings saved. The password is not displayed again.')
    setSmtpPass('')
  }

  async function saveStorageLimit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await run('storage-limit', 'update_storage_config', { patch: { fileSizeLimit: Number(form.get('fileSizeLimit')) } }, 'Global Storage upload limit updated.')
  }

  async function toggleStorageFeature(key: string, enabled: boolean) {
    await run('storage-feature-' + key, 'update_storage_config', {
      patch: { features: { [key]: { enabled: !enabled } } },
    }, 'Storage feature setting updated.')
  }

  async function saveEmailTemplates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const patch: Record<string, unknown> = {}
    for (const item of emailTemplates) {
      const subject = String(form.get(item.subject) || '').trim()
      const content = String(form.get(item.content) || '').trim()
      if (subject) patch[item.subject] = subject
      if (content) patch[item.content] = content
    }
    await run('email-templates', 'update_auth', { patch }, 'Email templates saved.')
  }

  async function createBucket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await run('create-bucket', 'create_storage_bucket', {
      id: bucketId.trim(), public: bucketPublic, allowedMimeTypes: bucketMimeTypes,
    }, 'Storage bucket created.')
    setBucketId('')
    setBucketPublic(false)
    setBucketMimeTypes('')
  }

  return <section className="supabase-control-centre">
    <header className="scc-header">
      <div>
        <div className="scc-eyebrow">PROJECT OPERATIONS · SUPER ADMIN ONLY</div>
        <h2>Supabase Control Centre</h2>
        <p>Manage the Tikora Supabase project from one protected workspace.</p>
      </div>
      <div className="scc-project-pill"><span className="scc-live-dot" /> Tikora · {projectRef}</div>
    </header>

    {needsToken && <div className="scc-setup-callout">
      <strong>Project-management connection needs a one-time setup</strong>
      <p>User and bucket operations use Tikora’s protected server connection. Auth providers, project configuration, advisors, database inventory, functions and secret metadata require a scoped Supabase Management API token.</p>
      <ol>
        <li><a href="https://supabase.com/dashboard/account/tokens" target="_blank" rel="noreferrer">Open Supabase access tokens</a>. Create a scoped token restricted to this project and only the required read/write scopes, when scoped tokens are available to your account.</li>
        <li>Scoped tokens are rolling out gradually. A classic personal access token has broad account-wide access across organizations and projects; do not use one unless the project owner explicitly accepts that larger access scope.</li>
        <li>In Supabase Dashboard, open Project Settings → Edge Functions → Secrets.</li>
        <li>Add <code>SUPABASE_MANAGEMENT_API_TOKEN</code> with that token as its value. Never put it in a <code>VITE_</code> variable, GitHub source file or browser storage.</li>
        <li>Return to this panel and press Refresh.</li>
      </ol>
      <a href="https://supabase.com/dashboard/project/wqakxkumflxptmhwktoz/settings/functions" target="_blank" rel="noreferrer">Open Tikora Edge Function secrets</a>
    </div>}

    <div className="scc-toolbar">
      <nav className="scc-nav" aria-label="Supabase project controls">
        {sections.map(item => <button key={item.id} className={section === item.id ? 'active' : ''} onClick={() => setSection(item.id)}>
          <strong>{item.label}</strong><small>{item.detail}</small>
        </button>)}
      </nav>
      <div className="scc-main">
        <div className="scc-actions">
          <div><span className="scc-section-label">TIKORA PROJECT</span><h3>{sections.find(item => item.id === section)?.label}</h3></div>
          <div className="scc-action-buttons"><button type="button" onClick={() => void refresh()} disabled={loading || Boolean(busy)}>↻ Refresh</button><a href={dashboardUrl} target="_blank" rel="noreferrer">Open Supabase Dashboard ↗</a></div>
        </div>
        {notice && <div className="scc-alert success" role="status">{notice}</div>}
        {errors.action && <div className="scc-alert error" role="alert">{errors.action}</div>}
        {loading && <div className="scc-loading">Refreshing Supabase project information…</div>}

        {section === 'overview' && <div className="scc-panel-grid">
          <article className="scc-card"><span>Project reference</span><strong>{projectRef}</strong><small>Canada · Central</small></article>
          <article className="scc-card"><span>Auth users loaded</span><strong>{users.length}</strong><small>First page · up to 50</small></article>
          <article className="scc-card"><span>Storage buckets</span><strong>{buckets.length}</strong><small>Project-level bucket inventory</small></article>
          <article className="scc-card"><span>Edge Functions</span><strong>{functions.length}</strong><small>Function metadata</small></article>
          <article className="scc-card"><span>Project secrets</span><strong>{secrets.length}</strong><small>Names only; values never returned</small></article>
          <article className="scc-card"><span>API key records</span><strong>{apiKeys.length}</strong><small>Key values are always redacted</small></article>
          <div className="scc-wide-card">
            <h4>Control coverage</h4>
            <p>Authentication, registered users, email delivery, Storage buckets, database inventory, Realtime configuration, Edge Functions, secret metadata, API-key metadata and security advisors.</p>
            {hasErrors && <p className="scc-muted">Some panels are not connected yet. Check the status shown inside each section and confirm the Management API token has the required project-scoped permissions.</p>}
            <p className="scc-muted">Billing, organization membership, project deletion, restore points, PITR recovery and some infrastructure operations remain in Supabase’s own dashboard because they are account-owner or high-impact actions.</p>
          </div>
        </div>}

        {section === 'authentication' && <div className="scc-content">
          {errors.auth && <div className="scc-alert warning">{errors.auth}</div>}
          <div className="scc-card scc-list-card">
            <h4>Authentication behaviour</h4>
            {authSwitches.map(item => {
              const value = auth[item.key]
              const checked = value === true
              return <div className="scc-setting-row" key={item.key}>
                <div><strong>{item.label}</strong><small>{item.hint}</small></div>
                <div className="scc-setting-control"><span>{checked ? 'Enabled' : 'Disabled'}</span><Switch checked={checked} disabled={Boolean(busy)} label={item.label} onChange={() => void toggleAuth(item.key, checked)} /></div>
              </div>
            })}
          </div>
          <div className="scc-card">
            <h4>Authentication security</h4>
            {securitySwitches.map(item => {
              const checked = auth[item.key] === true
              return <div className="scc-setting-row" key={item.key}>
                <div><strong>{item.label}</strong><small>{item.hint}</small></div>
                <div className="scc-setting-control"><span>{checked ? 'Enabled' : 'Disabled'}</span><Switch checked={checked} disabled={Boolean(busy)} label={item.label} onChange={() => void toggleAuth(item.key, checked)} /></div>
              </div>
            })}
            <form className="scc-inline-form" onSubmit={event => {
              event.preventDefault()
              const length = Number(new FormData(event.currentTarget).get('password_min_length'))
              void run('password-min-length', 'update_auth', { patch: { password_min_length: length } }, 'Minimum password length updated.')
            }}>
              <label className="scc-min-password">Minimum password length<input name="password_min_length" type="number" min="8" max="72" defaultValue={String(auth.password_min_length || 8)} /></label>
              <button type="submit" disabled={Boolean(busy)}>Save password policy</button>
            </form>
            <p className="scc-muted">Supabase Auth can reject passwords found in known data breaches using HaveIBeenPwned. This feature requires the Supabase Pro plan or above.</p>
          </div>
          <div className="scc-card">
            <h4>External identity providers</h4>
            <p className="scc-muted">Enable only providers that have been registered with their identity provider. A blank credential field keeps the existing credential unchanged.</p>
            <div className="scc-provider-grid">
              {providers.map(provider => {
                const enabled = auth['external_' + provider.id + '_enabled'] === true
                return <details className="scc-provider" key={provider.id}>
                  <summary><span><strong>{provider.label}</strong><small>{enabled ? 'Enabled' : 'Disabled'} · {auth['external_' + provider.id + '_secret_configured'] ? 'Credential set' : 'No saved secret detected'}</small></span><Switch checked={enabled} disabled={Boolean(busy)} label={provider.label + ' enabled'} onChange={() => void saveProvider(provider.id, !enabled)} /></summary>
                  <label>Client ID<input value={providerIds[provider.id] ?? String(auth['external_' + provider.id + '_client_id'] || '')} onChange={event => setProviderIds(current => ({ ...current, [provider.id]: event.target.value }))} placeholder="Optional · enter to update" /></label>
                  <label>Client secret<input type="password" autoComplete="new-password" value={providerSecrets[provider.id] || ''} onChange={event => setProviderSecrets(current => ({ ...current, [provider.id]: event.target.value }))} placeholder="Leave blank to keep current credential" /></label>
                  <button type="button" disabled={Boolean(busy)} onClick={() => void saveProvider(provider.id, enabled)}>Save {provider.label}</button>
                </details>
              })}
            </div>
          </div>
          <div className="scc-note">Provider secrets are sent directly to the protected Edge Function and Supabase Management API. They are never read back into the browser or included in Tikora’s audit details.</div>
        </div>}

        {section === 'users' && <div className="scc-content">
          {errors.users && <div className="scc-alert error">{errors.users}</div>}
          <div className="scc-card">
            <div className="scc-card-heading"><div><h4>Supabase Auth users</h4><p>Search the loaded page, invite users, confirm email addresses and suspend or restore accounts.</p></div><span>{users.length} loaded</span></div>
            <form className="scc-inline-form" onSubmit={event => { event.preventDefault(); void run('invite', 'invite_user', { email: inviteEmail }, 'Invitation email requested.') }}>
              <input type="email" required value={inviteEmail} onChange={event => setInviteEmail(event.target.value)} placeholder="Invite by email address" />
              <button type="submit" disabled={Boolean(busy)}>Send invitation</button>
            </form>
            <input className="scc-search" value={userSearch} onChange={event => setUserSearch(event.target.value)} placeholder="Filter loaded users by email or user ID" />
            <div className="scc-table-scroll"><table className="scc-table"><thead><tr><th>User</th><th>Created</th><th>Last sign-in</th><th>Confirmed</th><th>Status</th><th>Providers / Role</th><th>Actions</th></tr></thead><tbody>
              {filteredUsers.map(user => {
                const banned = Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now())
                const protectedUser = Boolean(user.admin_role)
                return <tr key={user.id}><td><strong>{user.email || user.phone || 'Anonymous'}</strong><small>{user.id}</small></td><td>{date(user.created_at)}</td><td>{date(user.last_sign_in_at)}</td><td>{user.confirmed_at ? 'Yes' : 'No'}</td><td><span className={'scc-state ' + (banned ? 'danger' : 'good')}>{banned ? 'Banned' : 'Active'}</span></td><td>{user.admin_role ? user.admin_role.replace('_', ' ') + ' · protected' : (user.providers?.join(', ') || (user.is_anonymous ? 'Anonymous' : '—'))}</td><td className="scc-row-actions">
                  {!user.confirmed_at && !protectedUser && <button type="button" disabled={Boolean(busy)} onClick={() => void run(user.id, 'update_user', { userId: user.id, operation: 'confirm_email' }, 'Email marked as confirmed.')}>Confirm email</button>}
                  {!protectedUser && <button type="button" disabled={Boolean(busy)} onClick={() => {
                    const next = banned ? 'unban' : 'ban'
                    if (banned) { if (window.confirm('Restore ' + (user.email || user.id) + '?')) void run(user.id, 'update_user', { userId: user.id, operation: next }, 'User restored.') } else { const reason = window.prompt('Enter a moderation reason for suspending ' + (user.email || user.id) + ':')?.trim() || ''; if (reason && window.confirm('Suspend this account?')) void run(user.id, 'update_user', { userId: user.id, operation: next, reason }, 'User suspended.') }
                  }}>{banned ? 'Restore' : 'Suspend'}</button>}
                </td></tr>
              })}
              {!filteredUsers.length && <tr><td colSpan={7}>No matching users on this page.</td></tr>}
            </tbody></table></div>
            <p className="scc-muted">This view loads the first 50 Auth users. It does not expose passwords, refresh tokens, raw user metadata or service-role credentials. Tikora’s existing account moderation tools remain available in the main Admin Centre.</p>
          </div>
        </div>}

        {section === 'email' && <div className="scc-content">
          {errors.auth && <div className="scc-alert warning">{errors.auth}</div>}
          <form key={String(auth.smtp_host || '') + '|' + String(auth.smtp_admin_email || '') + '|' + String(auth.smtp_user || '')} className="scc-card scc-form" onSubmit={saveEmail}>
            <h4>Custom SMTP configuration</h4>
            <p className="scc-muted">Use a trusted email service. Changing SMTP settings affects authentication and transactional emails for this Supabase project.</p>
            <label>Sender email<input name="smtp_admin_email" type="email" defaultValue={String(auth.smtp_admin_email || '')} placeholder="no-reply@your-domain.com" /></label>
            <label>SMTP host<input name="smtp_host" defaultValue={String(auth.smtp_host || '')} placeholder="smtp.example.com" /></label>
            <div className="scc-two-col"><label>SMTP port<input name="smtp_port" type="number" min="1" max="65535" defaultValue={String(auth.smtp_port || '')} /></label><label>SMTP username<input name="smtp_user" defaultValue={String(auth.smtp_user || '')} /></label></div>
            <label>Sender name<input name="smtp_sender_name" defaultValue={String(auth.smtp_sender_name || '')} placeholder="Tikora" /></label>
            <label>Replace SMTP password<input type="password" autoComplete="new-password" value={smtpPass} onChange={event => setSmtpPass(event.target.value)} placeholder={auth.smtp_pass_configured ? 'Password configured · leave blank to keep' : 'Enter SMTP password'} /></label>
            <button type="submit" disabled={Boolean(busy)}>Save SMTP configuration</button>
          </form>
          <div className="scc-card scc-setting-row">
            <div><strong>Email confirmation</strong><small>Enable or disable automatic email confirmation for new sign-ins.</small></div>
            <div className="scc-setting-control"><span>{auth.mailer_autoconfirm ? 'Auto-confirm on' : 'Confirm by email'}</span><Switch checked={auth.mailer_autoconfirm === true} disabled={Boolean(busy)} label="Automatic email confirmation" onChange={() => void toggleAuth('mailer_autoconfirm', auth.mailer_autoconfirm === true)} /></div>
          </div>
          <form key={emailTemplates.map(item => String(auth[item.subject] || '')).join('|')} className="scc-card scc-form" onSubmit={saveEmailTemplates}>
            <h4>Authentication email templates</h4>
            <p className="scc-muted">Edit the subjects and HTML bodies Supabase sends for standard Auth emails. Use the Supabase dashboard for provider-level delivery logs and sender-domain verification.</p>
            {emailTemplates.map(item => <details key={item.label} className="scc-template">
              <summary>{item.label}</summary>
              <label>Email subject<input name={item.subject} defaultValue={String(auth[item.subject] || '')} /></label>
              <label>HTML email body<textarea name={item.content} rows={7} defaultValue={String(auth[item.content] || '')} /></label>
            </details>)}
            <button type="submit" disabled={Boolean(busy)}>Save email templates</button>
          </form>
          <a className="scc-text-link" href={dashboardUrl + '/auth/templates'} target="_blank" rel="noreferrer">Open Auth email templates ↗</a>
        </div>}

        {section === 'storage' && <div className="scc-content">
          {errors.buckets && <div className="scc-alert error">{errors.buckets}</div>}
          {errors.storageConfig && <div className="scc-alert warning">{errors.storageConfig}</div>}
          <div className="scc-card">
            <h4>Storage configuration</h4>
            <div className="scc-kv-grid">
              <div><span>Global file size limit</span><strong>{readable(storageConfig.fileSizeLimit)} bytes</strong></div>
              <div><span>Image transformation</span><strong>{readable((storageFeatures.imageTransformation as Record<string, unknown> | undefined)?.enabled)}</strong></div>
              <div><span>S3 protocol</span><strong>{readable((storageFeatures.s3Protocol as Record<string, unknown> | undefined)?.enabled)}</strong></div>
              <div><span>Purge cache</span><strong>{readable((storageFeatures.purgeCache as Record<string, unknown> | undefined)?.enabled)}</strong></div>
            </div>
            <form className="scc-inline-form scc-storage-limit" onSubmit={saveStorageLimit}>
              <label>Global maximum file size (bytes)<input name="fileSizeLimit" type="number" min="1" max="5368709120" defaultValue={String(storageConfig.fileSizeLimit || '')} key={String(storageConfig.fileSizeLimit || '')} required /></label>
              <button type="submit" disabled={Boolean(busy)}>Save limit</button>
            </form>
            {(['imageTransformation', 's3Protocol', 'purgeCache'] as const).map(key => {
              const config = storageFeatures[key] as Record<string, unknown> | undefined
              const enabled = config?.enabled === true
              const label = key === 'imageTransformation' ? 'Image transformations' : key === 's3Protocol' ? 'S3 protocol support' : 'Storage cache purge'
              return <div className="scc-setting-row" key={key}>
                <div><strong>{label}</strong><small>Project-wide Storage feature toggle.</small></div>
                <div className="scc-setting-control"><span>{enabled ? 'Enabled' : 'Disabled'}</span><Switch checked={enabled} disabled={Boolean(busy)} label={label} onChange={() => {
                  if (key === 's3Protocol' && enabled && !window.confirm('Disabling S3 protocol support may interrupt external S3-compatible clients. Continue?')) return
                  void toggleStorageFeature(key, enabled)
                }} /></div>
              </div>
            })}
            <p className="scc-muted">Changing the global file limit or project-wide Storage features affects every bucket. Image transformations may be plan-limited. Test integrations before disabling S3 support.</p>
          </div>
          <div className="scc-card">
            <div className="scc-card-heading"><div><h4>Storage buckets</h4><p>Manage bucket visibility and upload MIME-type restrictions.</p></div><span>{buckets.length} buckets</span></div>
            <form className="scc-inline-form scc-bucket-form" onSubmit={createBucket}>
              <input required value={bucketId} onChange={event => setBucketId(event.target.value.toLowerCase())} placeholder="new-bucket-name" />
              <input value={bucketMimeTypes} onChange={event => setBucketMimeTypes(event.target.value)} placeholder="image/*,video/mp4 (optional)" />
              <label className="scc-check"><input type="checkbox" checked={bucketPublic} onChange={event => setBucketPublic(event.target.checked)} /> Public</label>
              <button type="submit" disabled={Boolean(busy)}>Create bucket</button>
            </form>
            <div className="scc-table-scroll"><table className="scc-table"><thead><tr><th>Bucket</th><th>Visibility</th><th>Max file size</th><th>Allowed MIME types</th><th>Actions</th></tr></thead><tbody>
              {buckets.map(bucket => <tr key={bucket.id}><td><strong>{bucket.name}</strong><small>{bucket.id}</small></td><td><span className={'scc-state ' + (bucket.public ? 'warning' : 'good')}>{bucket.public ? 'Public' : 'Private'}</span></td><td>{bucket.fileSizeLimit ? bucket.fileSizeLimit.toLocaleString() + ' bytes' : 'Project default'}</td><td>{bucket.allowedMimeTypes?.join(', ') || 'Any (subject to other rules)'}</td><td className="scc-row-actions">
                <button type="button" disabled={Boolean(busy)} onClick={() => {
                  if (!bucket.public && !window.confirm('Make bucket ' + bucket.id + ' public? Anyone who has an object URL may access its contents.')) return
                  void run(bucket.id, 'update_storage_bucket', { id: bucket.id, public: !bucket.public }, 'Bucket visibility updated.')
                }}>{bucket.public ? 'Make private' : 'Make public'}</button>
                <button type="button" className="danger" disabled={Boolean(busy)} onClick={() => {
                  const typed = window.prompt('To delete this bucket, type its exact ID. A non-empty bucket will be rejected.')
                  if (typed === bucket.id) void run(bucket.id, 'delete_storage_bucket', { id: bucket.id, confirmId: typed }, 'Bucket deleted.')
                }}>Delete</button>
              </td></tr>)}
              {!buckets.length && <tr><td colSpan={5}>No buckets returned.</td></tr>}
            </tbody></table></div>
          </div>
        </div>}

        {section === 'database' && <div className="scc-content">
          {errors.databaseConfig && <div className="scc-alert warning">{errors.databaseConfig}</div>}
          {errors.databaseInventory && <div className="scc-alert warning">{errors.databaseInventory}</div>}
          <div className="scc-card">
            <h4>Postgres service configuration</h4>
            <pre className="scc-json">{JSON.stringify(data.databaseConfig ?? { unavailable: true }, null, 2)}</pre>
          </div>
          <div className="scc-card">
            <h4>Database object and RLS inventory</h4>
            <p className="scc-muted">Read-only catalog inventory. No SQL editor or destructive query runner is exposed in Admin Centre.</p>
            <pre className="scc-json">{JSON.stringify(data.databaseInventory ?? { unavailable: true }, null, 2)}</pre>
          </div>
          <a className="scc-text-link" href={dashboardUrl + '/editor'} target="_blank" rel="noreferrer">Open SQL Editor ↗</a>
        </div>}

        {section === 'realtime' && <div className="scc-content">
          {errors.realtime && <div className="scc-alert warning">{errors.realtime}</div>}
          <div className="scc-card">
            <h4>Realtime service configuration</h4>
            <p className="scc-muted">The current service configuration is displayed here. Realtime settings remain read-only in this panel until each update field has a validated API contract.</p>
            <pre className="scc-json">{JSON.stringify(data.realtime ?? { unavailable: true }, null, 2)}</pre>
          </div>
          <a className="scc-text-link" href={dashboardUrl + '/database/replication'} target="_blank" rel="noreferrer">Open Realtime settings ↗</a>
        </div>}

        {section === 'functions' && <div className="scc-content">
          {errors.functions && <div className="scc-alert warning">{errors.functions}</div>}
          <div className="scc-card">
            <h4>Deployed Edge Functions</h4>
            <div className="scc-function-list">{functions.map((fn, index) => <div key={String(fn.id || fn.slug || index)}>
              <div><strong>{String(fn.name || fn.slug || 'Edge Function')}</strong><small>{String(fn.slug || '')} · v{String(fn.version || '—')}</small></div>
              <span className={'scc-state ' + (fn.status === 'ACTIVE' ? 'good' : 'warning')}>{String(fn.status || 'Unknown')}</span>
            </div>)}
            {!functions.length && <p className="scc-muted">No function metadata is available.</p>}</div>
          </div>
          <p className="scc-muted">Function source deployment, version control and rollback are handled through Tikora’s GitHub/CI workflow. Use the dashboard for invocation metrics and logs.</p>
          <a className="scc-text-link" href={dashboardUrl + '/functions'} target="_blank" rel="noreferrer">Open Edge Functions ↗</a>
        </div>}

        {section === 'secrets' && <div className="scc-content">
          {errors.secrets && <div className="scc-alert warning">{errors.secrets}</div>}
          {errors.apiKeys && <div className="scc-alert warning">{errors.apiKeys}</div>}
          <div className="scc-card">
            <h4>Edge Function secrets</h4>
            <p className="scc-muted">Only secret names are displayed. Secret values are never returned by this panel.</p>
            <div className="scc-function-list">{secrets.map((secret, index) => <div key={String(secret.name || index)}><strong>{String(secret.name || 'Unnamed secret')}</strong><small>{date(String(secret.updated_at || '') || null)}</small><span className="scc-state good">Value hidden</span></div>)}
              {!secrets.length && <p className="scc-muted">No secret metadata available.</p>}</div>
          </div>
          <div className="scc-card">
            <h4>API key metadata</h4>
            <div className="scc-function-list">{apiKeys.map((key, index) => <div key={String(key.name || index)}><strong>{String(key.name || key.type || 'API key')}</strong><small>{date(String(key.created_at || '') || null)}</small><span className={'scc-state ' + (key.disabled ? 'danger' : 'good')}>{key.disabled ? 'Disabled' : 'Active · value hidden'}</span></div>)}
              {!apiKeys.length && <p className="scc-muted">No API key metadata available.</p>}</div>
          </div>
          <a className="scc-text-link" href={dashboardUrl + '/settings/functions'} target="_blank" rel="noreferrer">Open Edge Function secrets ↗</a>
          <a className="scc-text-link" href={dashboardUrl + '/settings/api'} target="_blank" rel="noreferrer">Open API keys ↗</a>
        </div>}

        {section === 'security' && <div className="scc-content">
          {errors.security && <div className="scc-alert warning">{errors.security}</div>}
          <div className="scc-card">
            <h4>Security, performance and health advisors</h4>
            <p className="scc-muted">Findings are read from Supabase advisors. Review each finding before changing production access policies or database functions.</p>
            <pre className="scc-json">{JSON.stringify(data.security ?? { unavailable: true }, null, 2)}</pre>
          </div>
          <div className="scc-note"><strong>Important current finding:</strong> Supabase reported that leaked-password protection is disabled for this project. Review the Auth password-security setting and enable it after confirming the sign-in requirements.</div>
          <div className="scc-card">
            <h4>High-impact security controls</h4>
            <p>Network restrictions, SSL enforcement, JWT signing keys, project secrets and RLS policies can interrupt production access. They are exposed as status or dashboard links here; changes that could lock out users or services require a dedicated confirmation workflow.</p>
            <div className="scc-link-list">
              <a href={dashboardUrl + '/auth/policies'} target="_blank" rel="noreferrer">Auth security & password protection ↗</a>
              <a href={dashboardUrl + '/settings/api'} target="_blank" rel="noreferrer">JWT and API keys ↗</a>
              <a href={dashboardUrl + '/database/policies'} target="_blank" rel="noreferrer">Database RLS policies ↗</a>
              <a href={dashboardUrl + '/settings/network'} target="_blank" rel="noreferrer">Network restrictions ↗</a>
            </div>
          </div>
        </div>}
      </div>
    </div>
  </section>
}
