import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import './tikora-network.css'

type NetworkPage = 'overview' | 'internet' | 'ethernet' | 'wireless' | 'devices' | 'security' | 'routing' | 'performance' | 'lab' | 'gateway' | 'settings'
type Props = { session: Session | null; onClose: () => void }
type NetworkWorkspace = { id: string; name: string; created_at?: string }
type NetworkGateway = {
  id: string
  name: string
  status: 'pending' | 'active' | 'offline' | 'revoked'
  operating_system: string | null
  agent_version: string | null
  last_seen_at: string | null
}
type NetworkInterfaceTelemetry = {
  name: string
  receiveBytesPerSecond?: number | null
  transmitBytesPerSecond?: number | null
}
type NetworkTelemetryPayload = {
  collectedAt?: string
  host?: {
    platform?: string
    architecture?: string
    uptimeSeconds?: number
    loadAverage?: number[]
    totalMemoryBytes?: number
    usedMemoryBytes?: number
  }
  network?: {
    available?: boolean
    source?: string | null
    note?: string
    interfaces?: NetworkInterfaceTelemetry[]
  }
}
type NetworkTelemetryRecord = {
  id: string
  gateway_id: string
  captured_at: string
  payload: NetworkTelemetryPayload
}
const STANDALONE_ORIGIN = 'https://tikora-network.onrender.com'
const STANDALONE_URL = STANDALONE_ORIGIN + '/'
const navigation: { id: NetworkPage; label: string; icon: string; group: string }[] = [
  { id: 'overview', label: 'Overview', icon: '◈', group: 'Workspace' },
  { id: 'internet', label: 'Internet & WAN', icon: '⌁', group: 'Workspace' },
  { id: 'ethernet', label: 'Ethernet & switches', icon: '▤', group: 'Workspace' },
  { id: 'wireless', label: 'Wi-Fi & hotspots', icon: '◉', group: 'Workspace' },
  { id: 'devices', label: 'Connected devices', icon: '▦', group: 'Workspace' },
  { id: 'security', label: 'Security & firewall', icon: '⬡', group: 'Network services' },
  { id: 'routing', label: 'Routing & IP', icon: '⇄', group: 'Network services' },
  { id: 'performance', label: 'Performance', icon: '↯', group: 'Network services' },
  { id: 'lab', label: 'Network laboratory', icon: '⌘', group: 'Network services' },
  { id: 'gateway', label: 'Gateway integrations', icon: '⛓', group: 'Administration' },
  { id: 'settings', label: 'Settings', icon: '⚙', group: 'Administration' },
]
const modules = [
  { title: 'WAN & modem management', text: 'Provider profiles, WAN links, modem inventory, health checks and multi-WAN failover.', icon: '⌁' },
  { title: 'Ethernet & switching', text: 'Interface inventory, port state, switch discovery, VLANs and PoE where supported.', icon: '▤' },
  { title: 'Wireless & mesh', text: 'Wi-Fi profiles, hotspots, guest access, access points, repeaters and mesh nodes.', icon: '◉' },
  { title: 'Network security', text: 'Firewall policy, device access, DNS protection, VPN and auditable changes.', icon: '⬡' },
  { title: 'Routing & IPAM', text: 'IPv4, IPv6, DHCP, DNS, NAT, static routes and address reservations.', icon: '⇄' },
  { title: 'Monitoring & diagnostics', text: 'Throughput, latency, jitter, packet loss, link events and network health.', icon: '↯' },
]
const NETWORK_API_BASE = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '') + '/functions/v1/tikora-network-api'
async function requestTikoraNetworkApi(session: Session, path: string, init: RequestInit = {}) {
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!session.access_token || !publishableKey || !NETWORK_API_BASE.startsWith('https://')) {
    throw new Error('Network API configuration is unavailable.')
  }
  const headers = new Headers(init.headers)
  headers.set('authorization', 'Bearer ' + session.access_token)
  headers.set('apikey', publishableKey)
  headers.set('accept', 'application/json')
  if (init.body !== undefined) headers.set('content-type', 'application/json')
  const response = await fetch(NETWORK_API_BASE + path, { ...init, headers, cache: 'no-store' })
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const messages: Record<string, string> = {
      workspace_name_conflict: 'A workspace with that name already exists.',
      workspace_name_invalid: 'Use a workspace name between 3 and 80 characters.',
      workspace_gateway_pairing_forbidden: 'You do not have permission to pair gateways in this workspace.',
      workspace_gateway_revoke_forbidden: 'Only workspace owners and admins can revoke gateways.',
      gateway_not_found: 'This gateway is no longer registered in the selected workspace.',
      invalid_or_expired_session: 'Your TIKORA session has expired. Sign in again.',
    }
    throw new Error(messages[payload?.error] || 'The Network service could not complete that request.')
  }
  return payload
}

function Metric({ label, value, foot, icon }: { label: string; value: string; foot: string; icon: string }) {
  return <article className="tn-metric"><div className="tn-metric-top">{label}<span>{icon}</span></div><strong>{value}</strong><small>{foot}</small></article>
}
function ModuleCard({ item, onOpen }: { item: (typeof modules)[number]; onOpen: () => void }) {
  return <article className="tn-module"><span className="tn-module-icon">{item.icon}</span><h3>{item.title}</h3><p>{item.text}</p><button type="button" onClick={onOpen}>Open workspace <span>→</span></button></article>
}
function formatTelemetryBytes(value?: number | null) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return '—'
  if (value < 1000) return value.toFixed(0) + ' B'
  const units = ['KB', 'MB', 'GB', 'TB']
  let size = value
  let unit = -1
  do { size /= 1000; unit += 1 } while (size >= 1000 && unit < units.length - 1)
  return size.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : 2) + ' ' + units[unit]
}
function formatTelemetryUptime(value?: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return '—'
  const seconds = Math.floor(value)
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return (days ? days + 'd ' : '') + hours + 'h ' + minutes + 'm'
}
function NetworkTelemetryPanel({ record, loading }: { record: NetworkTelemetryRecord | null; loading: boolean }) {
  const host = record?.payload?.host
  const network = record?.payload?.network
  const interfaces = Array.isArray(network?.interfaces) ? network.interfaces.filter(item => item && typeof item.name === 'string') : []
  const hostPlatform = typeof host?.platform === 'string' ? host.platform : 'Unknown'
  const hostArchitecture = typeof host?.architecture === 'string' ? host.architecture : ''
  const networkSource = typeof network?.source === 'string' ? network.source : 'Operating-system counters'
  const networkNote = typeof network?.note === 'string' ? network.note : 'Host-level telemetry only. WAN throughput, router status and connected LAN devices are not measured by this agent.'
  const loadAverage = Array.isArray(host?.loadAverage) ? host.loadAverage.filter(value => typeof value === 'number' && Number.isFinite(value)) : []
  const memory = host?.usedMemoryBytes !== undefined && host?.totalMemoryBytes !== undefined
    ? formatTelemetryBytes(host.usedMemoryBytes) + ' / ' + formatTelemetryBytes(host.totalMemoryBytes)
    : '—'
  return <section className="tn-panel tn-telemetry-panel" aria-label="Latest gateway host telemetry">
    <div className="tn-panel-head"><div><b>Latest host telemetry</b><small>Signed snapshot from a paired gateway · not WAN speed or full LAN discovery</small></div><span className="tn-workspace-count">{loading ? 'Loading…' : record ? 'Latest snapshot' : 'No snapshot yet'}</span></div>
    {loading ? <p className="tn-telemetry-empty">Loading gateway telemetry…</p>
      : !record ? <p className="tn-telemetry-empty">No host telemetry is stored for this workspace yet. Pair a gateway and enable optional cloud sync on that computer.</p>
      : <>
        <div className="tn-telemetry-metrics">
          <div><small>Gateway host</small><b>{hostPlatform}{hostArchitecture ? ' · ' + hostArchitecture : ''}</b></div>
          <div><small>Uptime</small><b>{formatTelemetryUptime(host?.uptimeSeconds)}</b></div>
          <div><small>Memory used</small><b>{memory}</b></div>
          <div><small>Load average</small><b>{loadAverage.length ? loadAverage.map(value => value.toFixed(2)).join(' / ') : '—'}</b></div>
        </div>
        <div className="tn-telemetry-interface-list">
          <div className="tn-telemetry-interface-head"><b>Local interface counters</b><small>{network?.available ? networkSource : 'Counters unavailable on this OS'}</small></div>
          {interfaces.length ? interfaces.slice(0, 64).map(item => <div className="tn-telemetry-interface" key={item.name}>
            <b>{item.name}</b><span>↓ {item.receiveBytesPerSecond == null ? '—' : formatTelemetryBytes(item.receiveBytesPerSecond) + '/s'}</span><span>↑ {item.transmitBytesPerSecond == null ? '—' : formatTelemetryBytes(item.transmitBytesPerSecond) + '/s'}</span>
          </div>) : <p className="tn-telemetry-empty">This gateway has not provided per-interface byte counters.</p>}
        </div>
        <p className="tn-telemetry-foot">Captured {new Date(record.captured_at).toLocaleString()}. {networkNote}</p>
      </>}
  </section>
}
export default function TikoraNetworkFeature({ session, onClose }: Props) {
  const [page, setPage] = useState<NetworkPage>('overview')
  const [labMode, setLabMode] = useState(false)
  const [notice, setNotice] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const standaloneWindow = useRef<Window | null>(null)
  const [standaloneStatus, setStandaloneStatus] = useState('Not linked')
  const [networkApiStatus, setNetworkApiStatus] = useState('Checking API…')
  const [networkWorkspaces, setNetworkWorkspaces] = useState<NetworkWorkspace[]>([])
  const [workspaceName, setWorkspaceName] = useState('')
  const [workspaceLoading, setWorkspaceLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [workspaceSaving, setWorkspaceSaving] = useState(false)
  const [workspaceError, setWorkspaceError] = useState('')
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null)
  const [workspaceGateways, setWorkspaceGateways] = useState<NetworkGateway[]>([])
  const [gatewayInventoryLoading, setGatewayInventoryLoading] = useState(false)
  const [workspaceRole, setWorkspaceRole] = useState<string | null>(null)
  const [gatewayToRevokeId, setGatewayToRevokeId] = useState<string | null>(null)
  const [gatewayRevokingId, setGatewayRevokingId] = useState<string | null>(null)
  const [workspaceTelemetry, setWorkspaceTelemetry] = useState<NetworkTelemetryRecord[]>([])
  const [telemetryLoading, setTelemetryLoading] = useState(false)
  const [pairingLoading, setPairingLoading] = useState(false)
  const [pairingCode, setPairingCode] = useState('')
  const [pairingExpiresAt, setPairingExpiresAt] = useState('')
  const current = navigation.find(item => item.id === page)!
  const canRevokeGateway = workspaceRole === 'owner' || workspaceRole === 'admin'
  const groups = useMemo(() => [...new Set(navigation.map(item => item.group))], [])
  const showNotice = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 4200) }
  const go = (next: NetworkPage) => { setPage(next); setNotice(''); setMobileMenuOpen(false) }
  const refreshNetworkWorkspaces = useCallback(async () => {
    if (!session?.access_token) {
      setNetworkWorkspaces([])
      setSelectedWorkspaceId(null)
      return
    }
    setWorkspaceLoading(true)
    setWorkspaceError('')
    try {
      const payload = await requestTikoraNetworkApi(session, '/v1/workspaces')
      const rows = Array.isArray(payload?.workspaces) ? payload.workspaces as NetworkWorkspace[] : []
      setNetworkWorkspaces(rows)
      setSelectedWorkspaceId(previous => previous && rows.some(item => item.id === previous)
        ? previous
        : rows[0]?.id ?? null)
    } catch {
      setWorkspaceError('Workspaces are temporarily unavailable.')
    } finally {
      setWorkspaceLoading(false)
    }
  }, [session?.access_token, session?.user.id])

  const createNetworkWorkspace = async () => {
    const name = workspaceName.trim()
    if (name.length < 3 || name.length > 80) {
      showNotice('Workspace names must contain between 3 and 80 characters.')
      return
    }
    if (!session?.access_token) {
      showNotice('Sign in to TIKORA before creating a Network workspace.')
      return
    }
    setWorkspaceSaving(true)
    try {
      const payload = await requestTikoraNetworkApi(session, '/v1/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name }),
      })
      const created = payload?.workspace as NetworkWorkspace | undefined
      if (!created?.id) throw new Error('Workspace creation could not be verified.')
      setNetworkWorkspaces(current => [...current.filter(item => item.id !== created.id), created])
      setSelectedWorkspaceId(created.id)
      setWorkspaceName('')
      setWorkspaceError('')
      showNotice('Network workspace created. It is private to your TIKORA account until members are invited.')
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Workspace creation failed.')
    } finally {
      setWorkspaceSaving(false)
    }
  }

  useEffect(() => {
    if (!session?.access_token) {
      setNetworkApiStatus('Sign in required')
      setNetworkWorkspaces([])
      setSelectedWorkspaceId(null)
      return
    }
    const controller = new AbortController()
    setNetworkApiStatus('Checking API…')
    const verify = async () => {
      try {
        const payload = await requestTikoraNetworkApi(session, '/v1/me', { signal: controller.signal })
        if (payload?.authenticated !== true || payload?.user?.id !== session.user.id) {
          throw new Error('network_api_identity_mismatch')
        }
        setNetworkApiStatus('Authenticated')
        await refreshNetworkWorkspaces()
      } catch (error) {
        if (controller.signal.aborted) return
        setNetworkApiStatus(error instanceof Error && error.message.includes('expired') ? 'Session expired' : 'Unavailable')
      }
    }
    void verify()
    return () => controller.abort()
  }, [session?.access_token, session?.user.id, refreshNetworkWorkspaces])

  useEffect(() => {
    if (!session?.access_token || !selectedWorkspaceId) {
      setWorkspaceGateways([])
      setWorkspaceTelemetry([])
      setWorkspaceRole(null)
      setGatewayToRevokeId(null)
      setGatewayInventoryLoading(false)
      setTelemetryLoading(false)
      return
    }
    let active = true
    setWorkspaceRole(null)
    setGatewayToRevokeId(null)
    setGatewayInventoryLoading(true)
    setTelemetryLoading(true)
    requestTikoraNetworkApi(session, '/v1/workspaces/' + selectedWorkspaceId + '/gateways')
      .then(payload => {
        if (active) setWorkspaceGateways(Array.isArray(payload?.gateways) ? payload.gateways as NetworkGateway[] : [])
      })
      .catch(() => {
        if (active) setWorkspaceGateways([])
      })
      .finally(() => {
        if (active) setGatewayInventoryLoading(false)
      })
    requestTikoraNetworkApi(session, '/v1/workspaces/' + selectedWorkspaceId + '/telemetry?limit=20')
      .then(payload => {
        if (active) setWorkspaceTelemetry(Array.isArray(payload?.telemetry) ? payload.telemetry as NetworkTelemetryRecord[] : [])
      })
      .catch(() => {
        if (active) setWorkspaceTelemetry([])
      })
      .finally(() => {
        if (active) setTelemetryLoading(false)
      })
    requestTikoraNetworkApi(session, '/v1/workspaces/' + selectedWorkspaceId + '/membership')
      .then(payload => {
        const membership = payload?.membership
        if (active) setWorkspaceRole(membership?.status === 'active' && typeof membership.role === 'string' ? membership.role : null)
      })
      .catch(() => {
        if (active) setWorkspaceRole(null)
      })
    return () => { active = false }
  }, [session?.access_token, selectedWorkspaceId])

  const createGatewayPairing = async () => {
    if (!session?.access_token || !selectedWorkspaceId || pairingLoading) return
    setPairingLoading(true)
    setPairingCode('')
    setPairingExpiresAt('')
    try {
      const payload = await requestTikoraNetworkApi(
        session,
        '/v1/workspaces/' + selectedWorkspaceId + '/pairing',
        { method: 'POST', body: JSON.stringify({}) },
      )
      const code = payload?.pairing?.code
      const expiresAt = payload?.pairing?.expires_at
      if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(code) ||
          typeof expiresAt !== 'string' || !Number.isFinite(Date.parse(expiresAt))) {
        throw new Error('The server did not return a valid one-time pairing code.')
      }
      setPairingCode(code)
      setPairingExpiresAt(expiresAt)
      showNotice('One-time gateway code created. It expires in five minutes and can be used only once.')
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Gateway pairing could not be started.')
    } finally {
      setPairingLoading(false)
    }
  }

  const copyGatewayPairingCode = async () => {
    if (!pairingCode) return
    try {
      await navigator.clipboard.writeText(pairingCode)
      showNotice('One-time pairing code copied. Treat it as a temporary credential.')
    } catch {
      showNotice('Clipboard access is unavailable. Select and copy the displayed one-time code.')
    }
  }

  useEffect(() => {
    setPairingCode('')
    setPairingExpiresAt('')
  }, [selectedWorkspaceId])

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== STANDALONE_ORIGIN || event.source !== standaloneWindow.current) return
      if (event.data?.type === 'TIKORA_NETWORK_READY_V1' && event.data?.version === 1) {
        if (!session?.access_token) {
          setStandaloneStatus('Sign in to TIKORA first')
          return
        }
        standaloneWindow.current?.postMessage({
          type: 'TIKORA_NETWORK_SESSION_V1',
          version: 1,
          accessToken: session.access_token,
          expiresAt: (session.expires_at ?? 0) * 1000,
          supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
          publishableKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '',
        }, STANDALONE_ORIGIN)
        setStandaloneStatus('Verifying shared session…')
      }
      if (event.data?.type === 'TIKORA_NETWORK_SESSION_ACK_V1' && event.data?.version === 1) {
        if (event.data.userId === session?.user.id) setStandaloneStatus('Standalone session connected')
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [session?.access_token, session?.expires_at, session?.user.id])
  const revokeGateway = async (gateway: NetworkGateway) => {
    if (!session?.access_token || !selectedWorkspaceId || !canRevokeGateway ||
        gateway.status === 'revoked' || gatewayRevokingId) return
    setGatewayRevokingId(gateway.id)
    try {
      const result = await requestTikoraNetworkApi(
        session,
        '/v1/workspaces/' + selectedWorkspaceId + '/gateways/' + gateway.id + '/revoke',
        {
          method: 'POST',
          body: JSON.stringify({ reason: 'Revoked by workspace administrator in TIKORA Network.' }),
        },
      )
      setWorkspaceGateways(current => current.map(item =>
        item.id === gateway.id ? { ...item, status: 'revoked' } : item
      ))
      setGatewayToRevokeId(null)
      showNotice(result?.already_revoked ? 'Gateway access was already revoked.' : 'Gateway access revoked. Its signed requests will no longer be accepted.')
      try {
        const gatewayPayload = await requestTikoraNetworkApi(session, '/v1/workspaces/' + selectedWorkspaceId + '/gateways')
        setWorkspaceGateways(Array.isArray(gatewayPayload?.gateways) ? gatewayPayload.gateways as NetworkGateway[] : [])
      } catch {
        showNotice('Gateway was revoked, but its registry could not be refreshed. Refresh the workspace to confirm status.')
      }
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Gateway access could not be revoked.')
    } finally {
      setGatewayRevokingId(null)
    }
  }

  const refreshNetworkData = async () => {
    if (!session?.access_token || refreshing) return
    setRefreshing(true)
    try {
      const payload = await requestTikoraNetworkApi(session, '/v1/workspaces')
      const rows = Array.isArray(payload?.workspaces) ? payload.workspaces as NetworkWorkspace[] : []
      setNetworkWorkspaces(rows)
      const nextWorkspaceId = selectedWorkspaceId && rows.some(item => item.id === selectedWorkspaceId)
        ? selectedWorkspaceId
        : rows[0]?.id ?? null
      setSelectedWorkspaceId(nextWorkspaceId)
      setWorkspaceError('')
      if (nextWorkspaceId) {
        const [gatewayPayload, telemetryPayload, membershipPayload] = await Promise.all([
          requestTikoraNetworkApi(session, '/v1/workspaces/' + nextWorkspaceId + '/gateways'),
          requestTikoraNetworkApi(session, '/v1/workspaces/' + nextWorkspaceId + '/telemetry?limit=20'),
          requestTikoraNetworkApi(session, '/v1/workspaces/' + nextWorkspaceId + '/membership'),
        ])
        setWorkspaceGateways(Array.isArray(gatewayPayload?.gateways) ? gatewayPayload.gateways as NetworkGateway[] : [])
        setWorkspaceTelemetry(Array.isArray(telemetryPayload?.telemetry) ? telemetryPayload.telemetry as NetworkTelemetryRecord[] : [])
        setWorkspaceRole(membershipPayload?.membership?.status === 'active' && typeof membershipPayload?.membership?.role === 'string'
          ? membershipPayload.membership.role
          : null)
      } else {
        setWorkspaceGateways([])
        setWorkspaceTelemetry([])
        setWorkspaceRole(null)
      }
      showNotice('Workspace, gateway registry and host telemetry refreshed.')
    } catch {
      setWorkspaceError('Workspace or gateway inventory could not be refreshed.')
      showNotice('Unable to refresh Network workspace data. Try again shortly.')
    } finally {
      setRefreshing(false)
    }
  }

  const openStandalone = () => {
    if (!session?.access_token) {
      showNotice('Sign in to TIKORA to securely share your existing session with the standalone portal.')
      return
    }
    const popup = window.open(STANDALONE_URL, '_blank')
    if (!popup) {
      showNotice('The browser blocked the new tab. Allow pop-ups for TIKORA and try again.')
      return
    }
    standaloneWindow.current = popup
    setStandaloneStatus('Waiting for secure session link…')
  }
  return <section className="tn-shell">
    <aside className={mobileMenuOpen ? 'tn-sidebar mobile-open' : 'tn-sidebar'}>
      <div className="tn-brand"><span className="tn-brand-mark">TN</span><span><b>TIKORA NETWORK</b><small>NETWORK OPERATIONS</small></span></div>
      {groups.map(group => <div className="tn-nav-group" key={group}><label>{group}</label>{navigation.filter(item => item.group === group).map(item => <button key={item.id} type="button" className={page === item.id ? 'active' : ''} onClick={() => go(item.id)}><i>{item.icon}</i>{item.label}</button>)}</div>)}
      <div className="tn-sidebar-bottom"><span className="tn-live-dot" /> TIKORA account connected<small>{session?.user.email || 'Authenticated session'}</small></div>
    </aside>
    <main className="tn-main">
      <header className="tn-header"><div className="tn-header-title"><button type="button" className="tn-mobile-menu" aria-label="Open network navigation" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>☰</button><span className="tn-mobile-brand">TIKORA NETWORK</span><span className="tn-breadcrumb">Network Hub / <b>{current.label}</b></span></div><div className="tn-header-actions"><span className="tn-session"><i/> Shared TIKORA session · API {networkApiStatus} · {standaloneStatus}</span><button type="button" className="tn-button tn-standalone-button" onClick={openStandalone}>Open standalone</button><button type="button" className="tn-button tn-refresh-button" disabled={refreshing || workspaceLoading || gatewayInventoryLoading} onClick={() => void refreshNetworkData()}>{refreshing ? 'Refreshing…' : '↻ Refresh'}</button><button type="button" className="tn-button tn-primary" onClick={() => go('gateway')}>＋ Pair gateway</button><button type="button" className="tn-button tn-close" onClick={onClose}>Back to TIKORA</button></div></header>
      <div className="tn-content">
        {notice && <div className="tn-notice" role="status">{notice}</div>}
        {page === 'overview' && <>
          <div className="tn-heading"><div><span className="tn-eyebrow">UNIFIED NETWORK INTELLIGENCE</span><h1>Network overview</h1><p>Your wired and wireless environment, in one command center.</p></div><span className="tn-mode-pill">● API {networkApiStatus} · {workspaceGateways.length ? workspaceGateways.length + ' gateway(s) registered' : 'gateway not paired'}</span></div>
          <section className="tn-panel tn-workspace-panel" aria-label="Network workspaces">
            <div className="tn-panel-head"><div><b>Network workspaces</b><small>Create and manage private network workspaces under your TIKORA identity.</small></div><span className="tn-workspace-count">{networkWorkspaces.length} workspace{networkWorkspaces.length === 1 ? '' : 's'}</span></div>
            <div className="tn-workspace-create">
              <label className="tn-visually-hidden" htmlFor="tikora-network-workspace-name">New workspace name</label>
              <input id="tikora-network-workspace-name" value={workspaceName} maxLength={80} placeholder="e.g. Home Network" onChange={event => setWorkspaceName(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void createNetworkWorkspace() }} />
              <button type="button" className="tn-button tn-primary" disabled={workspaceSaving || workspaceLoading || networkApiStatus !== 'Authenticated'} onClick={() => void createNetworkWorkspace()}>{workspaceSaving ? 'Creating…' : '＋ Create workspace'}</button>
            </div>
            {workspaceError && <p className="tn-workspace-error" role="status">{workspaceError}</p>}
            <div className="tn-workspace-list">
              {workspaceLoading ? <p className="tn-workspace-empty">Loading your workspaces…</p>
                : networkWorkspaces.length === 0 ? <p className="tn-workspace-empty">No workspace yet. Create one to start organizing gateways and network devices.</p>
                : networkWorkspaces.map(workspace => <button type="button" key={workspace.id} className={selectedWorkspaceId === workspace.id ? 'tn-workspace-item active' : 'tn-workspace-item'} onClick={() => setSelectedWorkspaceId(workspace.id)}><span><b>{workspace.name}</b><small>Private TIKORA workspace</small></span><span className="tn-workspace-arrow">{selectedWorkspaceId === workspace.id ? 'Selected' : 'Open →'}</span></button>)}
            </div>
            {selectedWorkspaceId && <div className="tn-workspace-gateway-summary">
              <span><b>Gateway inventory</b><small>{gatewayInventoryLoading ? 'Checking inventory…' : workspaceGateways.length === 0 ? 'No gateways enrolled yet' : workspaceGateways.length + ' registered gateway(s)'}</small></span>
              <button type="button" className="tn-button tn-primary tn-pair-gateway" disabled={pairingLoading || gatewayInventoryLoading || networkApiStatus !== 'Authenticated'} onClick={() => void createGatewayPairing()}>{pairingLoading ? 'Creating code…' : '＋ Pair gateway'}</button>
            </div>}
            {pairingCode && <div className="tn-pairing-code-panel" role="status">
              <div><b>One-time gateway pairing code</b><small>Share it only with the computer you are pairing. It expires {new Date(pairingExpiresAt).toLocaleTimeString()}.</small></div>
              <code>{pairingCode}</code>
              <button type="button" className="tn-button" onClick={() => void copyGatewayPairingCode()}>Copy code</button>
              <p>On the gateway computer, configure the public TIKORA Supabase publishable key and gateway Edge Function URL, then run <code>npm run pair</code> in the agent folder and paste this code when prompted. The private Ed25519 key is generated and stored locally on that computer.</p>
            </div>}
          </section>
          <div className="tn-metrics"><Metric label="Network status" value={workspaceGateways.length ? 'Gateway registered' : 'Awaiting gateway'} foot={workspaceGateways.length ? 'Paired read-only gateway available' : 'Dashboard operational'} icon="◈"/><Metric label="Connected devices" value="—" foot="Discovery not connected" icon="▦"/><Metric label="Download throughput" value="— Mbps" foot="Live telemetry unavailable" icon="↓"/><Metric label="Upload throughput" value="— Mbps" foot="Live telemetry unavailable" icon="↑"/></div>
          {selectedWorkspaceId && <NetworkTelemetryPanel record={workspaceTelemetry[0] ?? null} loading={telemetryLoading}/>}
          <div className="tn-overview-grid">
            <article className="tn-panel"><div className="tn-panel-head"><div><b>Network topology</b><small>Logical overview · live nodes appear after gateway pairing</small></div><span className="tn-warning">Not paired</span></div><div className="tn-topology"><svg viewBox="0 0 640 260" role="img" aria-label="Logical network topology from internet to gateway, ethernet and Wi-Fi"><path d="M320 52V95M320 137V172H155V199M320 172H485V199" className="tn-link"/><path d="M155 229V246H70M155 229V246H240M485 229V246H405M485 229V246H565" className="tn-link tn-link-alt"/><g><rect x="266" y="12" width="108" height="40" rx="10"/><text x="320" y="30">INTERNET</text><text className="sub" x="320" y="43">WAN / ISP</text></g><g className="core"><rect x="262" y="95" width="116" height="42" rx="10"/><text x="320" y="114">GATEWAY</text><text className="sub" x="320" y="127">Router / Firewall</text></g><g><rect x="96" y="199" width="118" height="40" rx="10"/><text x="155" y="217">ETHERNET</text><text className="sub" x="155" y="230">Switch / LAN</text></g><g><rect x="426" y="199" width="118" height="40" rx="10"/><text x="485" y="217">WIRELESS</text><text className="sub" x="485" y="230">Access point</text></g><circle cx="70" cy="246" r="5"/><circle cx="240" cy="246" r="5"/><circle cx="405" cy="246" r="5"/><circle cx="565" cy="246" r="5"/></svg><div className="tn-legend"><span>● Logical component</span><span>Dashed links are intended network paths</span></div></div></article>
            <article className="tn-panel"><div className="tn-panel-head"><div><b>Service readiness</b><small>Module and integration status</small></div></div><div className="tn-service-list">{[['WAN & internet','Gateway required'],['Ethernet & switching','Agent required'],['Wi-Fi management','Compatible access point required'],['Security workspace','Policy workspace ready'],['Network laboratory','Simulation ready']].map(([name,desc],i)=><div className="tn-service" key={name}><span className="tn-service-icon">{['⌁','▤','◉','⬡','⌘'][i]}</span><span><b>{name}</b><small>{desc}</small></span><em className={i<3?'pending':''}>{i<3?'Pending':'Ready'}</em></div>)}</div></article>
          </div>
          <div className="tn-panel tn-lower"><div className="tn-panel-head"><div><b>Platform capabilities</b><small>One workspace for wired, wireless and virtual networking</small></div><button type="button" className="tn-link-button" onClick={() => go('gateway')}>Connect hardware →</button></div><div className="tn-modules">{modules.map((item,i)=><ModuleCard item={item} key={item.title} onOpen={() => go((['internet','ethernet','wireless','security','routing','performance'] as NetworkPage[])[i])}/>)}</div></div>
        </>}
        {page !== 'overview' && page !== 'settings' && <><div className="tn-heading"><div><span className="tn-eyebrow">TIKORA NETWORK / OPERATIONS</span><h1>{current.label}</h1><p>Configure, monitor and manage supported networking infrastructure.</p></div></div>{page === 'lab' && <div className="tn-panel tn-lab"><div className="tn-panel-head"><div><b>Virtual network laboratory</b><small>Simulation is isolated from live hardware.</small></div><button className="tn-button tn-primary" onClick={() => setLabMode(!labMode)}>{labMode?'Exit simulation':'Start simulation'}</button></div><div className="tn-lab-canvas"><div className="tn-lab-node">☁<small>Internet</small></div><span>······</span><div className="tn-lab-node">◈<small>Virtual router</small></div><span>······</span><div className="tn-lab-node">▤<small>Switch</small></div><span>······</span><div className="tn-lab-node">◉<small>Access point</small></div></div><p>{labMode?'Simulation mode is active. No live network settings are being changed.':'Start a safe topology preview to explore the virtual components.'}</p></div>}
          {page !== 'lab' && page !== 'gateway' && <div className="tn-notice">Live {current.label.toLowerCase()} operations are not connected yet. Pair a supported gateway or compatible hardware adapter to enable verified device discovery, telemetry and configuration.</div>}
          {page === 'gateway' ? <div className="tn-panel tn-gateway">
            <div className="tn-panel-head"><div><b>Secure gateway pairing</b><small>One-time enrollment · Ed25519 proof · read-only telemetry</small></div><span className="tn-warning">{workspaceGateways.length ? workspaceGateways.length + ' registered' : 'No gateway paired'}</span></div>
            <div className="tn-workspace-gateway-summary">
              <span><b>Selected workspace</b><small>{networkWorkspaces.find(item => item.id === selectedWorkspaceId)?.name || 'No workspace selected'}</small></span>
              <button type="button" className="tn-button" onClick={() => go('overview')}>Choose workspace</button>
            </div>
            {!selectedWorkspaceId && <p className="tn-muted">Create a private workspace or select one from Overview before requesting a gateway pairing code.</p>}
            {selectedWorkspaceId && <div className="tn-workspace-gateway-summary">
              <span><b>Enroll a gateway</b><small>A code is single-use and expires after five minutes.</small></span>
              <button type="button" className="tn-button tn-primary tn-pair-gateway" disabled={pairingLoading || gatewayInventoryLoading || networkApiStatus !== 'Authenticated'} onClick={() => void createGatewayPairing()}>{pairingLoading ? 'Creating code…' : '＋ Create pairing code'}</button>
            </div>}
            {pairingCode && <div className="tn-pairing-code-panel" role="status">
              <div><b>One-time gateway pairing code</b><small>Expires {new Date(pairingExpiresAt).toLocaleString()} · use once only</small></div>
              <code>{pairingCode}</code>
              <button type="button" className="tn-button" onClick={() => void copyGatewayPairingCode()}>Copy code</button>
              <p>On the gateway computer, set the public Supabase publishable key and gateway Edge Function URL, then run <code>npm run pair</code> in the agent folder and paste this code when prompted. The private Ed25519 key is generated and stored on that computer.</p>
            </div>}
            <div className="tn-panel-head"><div><b>Registered gateways</b><small>Refresh after a gateway finishes pairing to update this list.</small></div></div>
            <NetworkTelemetryPanel record={workspaceTelemetry[0] ?? null} loading={telemetryLoading}/>
            <div className="tn-workspace-list">
              {gatewayInventoryLoading ? <p className="tn-workspace-empty">Loading registered gateways…</p>
                : workspaceGateways.length === 0 ? <p className="tn-workspace-empty">No gateway has been enrolled in this workspace yet.</p>
                : workspaceGateways.map(gateway => <div className="tn-workspace-item tn-gateway-item" key={gateway.id}>
                    <span><b>{gateway.name}</b><small>{gateway.operating_system || 'OS not reported'} · Agent {gateway.agent_version || 'version not reported'} · Last seen {gateway.last_seen_at ? new Date(gateway.last_seen_at).toLocaleString() : 'not yet'}</small></span>
                    <span className="tn-gateway-row-actions">
                      <span className="tn-workspace-arrow">{gateway.status}</span>
                      {canRevokeGateway && gateway.status !== 'revoked' && (gatewayToRevokeId === gateway.id
                        ? <span className="tn-gateway-revoke-confirm"><small>Stop this gateway from sending signed requests?</small><button type="button" className="tn-button tn-danger" disabled={gatewayRevokingId === gateway.id} onClick={() => void revokeGateway(gateway)}>{gatewayRevokingId === gateway.id ? 'Revoking…' : 'Confirm revoke'}</button><button type="button" className="tn-button" disabled={gatewayRevokingId === gateway.id} onClick={() => setGatewayToRevokeId(null)}>Cancel</button></span>
                        : <button type="button" className="tn-button tn-revoke-button" disabled={Boolean(gatewayRevokingId)} onClick={() => setGatewayToRevokeId(gateway.id)} aria-label={'Revoke ' + gateway.name}>Revoke</button>)}
                    </span>
                  </div>)}
            </div>
            <div className="tn-gateway-steps">
              <div><b>01 · Install the agent</b><p>Install Node.js 20+ and the TIKORA Network gateway agent on a computer you own or are authorized to administer.</p></div>
              <div><b>02 · Pair this computer</b><p>Generate a five-minute code here, then run <code>npm run pair</code> on the gateway computer. The server verifies Ed25519 proof of private-key possession before activation.</p></div>
              <div><b>03 · Send telemetry (optional)</b><p>Cloud sync is off by default. Set <code>TIKORA_NETWORK_CLOUD_SYNC=true</code> and run <code>npm run sync</code> to send one signed heartbeat and host snapshot.</p></div>
              <div><b>04 · Review hardware support</b><p>The current gateway reports its own host and local interface counters. Router WAN state, LAN clients and configuration changes are not yet supported.</p></div>
            </div>
            <p className="tn-muted">Pairing proves gateway identity; it does not grant remote shell or router-control access. No Wi-Fi, hotspot, firewall, routing, DHCP, DNS, VLAN or Ethernet configuration is changed by this release.</p>
          </div> : page !== 'lab' && <div className="tn-modules tn-modules-page">{modules.map(item=><ModuleCard key={item.title} item={item} onOpen={() => showNotice(item.title+' requires a compatible gateway adapter; no live configuration was changed.')}/>)}</div>}
        </>}
        {page === 'settings' && <div className="tn-panel tn-settings"><h2>Workspace & identity</h2><p>Integrated TIKORA Network uses your existing TIKORA account and authenticated session. No separate Network Hub account or second sign-in is created.</p><div><b>Account</b><span>{session?.user.email || 'TIKORA authenticated user'}</span></div><div><b>Authentication</b><span>Shared TIKORA Supabase session</span></div><div><b>Operating mode</b><span>Ethernet + wireless balanced</span></div></div>}
        <footer className="tn-footer">TIKORA NETWORK <span>·</span> Secure control plane <span>·</span> Live operations require compatible hardware</footer>
      </div>
    </main>
  </section>
}
