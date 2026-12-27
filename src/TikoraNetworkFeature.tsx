import { useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import './tikora-network.css'

type NetworkPage = 'overview' | 'internet' | 'ethernet' | 'wireless' | 'devices' | 'security' | 'routing' | 'performance' | 'lab' | 'gateway' | 'settings'
type Props = { session: Session | null; onClose: () => void }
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
function Metric({ label, value, foot, icon }: { label: string; value: string; foot: string; icon: string }) {
  return <article className="tn-metric"><div className="tn-metric-top">{label}<span>{icon}</span></div><strong>{value}</strong><small>{foot}</small></article>
}
function ModuleCard({ item, onOpen }: { item: (typeof modules)[number]; onOpen: () => void }) {
  return <article className="tn-module"><span className="tn-module-icon">{item.icon}</span><h3>{item.title}</h3><p>{item.text}</p><button type="button" onClick={onOpen}>Open workspace <span>→</span></button></article>
}
export default function TikoraNetworkFeature({ session, onClose }: Props) {
  const [page, setPage] = useState<NetworkPage>('overview')
  const [labMode, setLabMode] = useState(false)
  const [notice, setNotice] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const standaloneWindow = useRef<Window | null>(null)
  const [standaloneStatus, setStandaloneStatus] = useState('Not linked')
  const [networkApiStatus, setNetworkApiStatus] = useState('Checking API…')
  const current = navigation.find(item => item.id === page)!
  const groups = useMemo(() => [...new Set(navigation.map(item => item.group))], [])
  const showNotice = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 4200) }
  const go = (next: NetworkPage) => { setPage(next); setNotice(''); setMobileMenuOpen(false) }
  useEffect(() => {
    if (!session?.access_token) {
      setNetworkApiStatus('Sign in required')
      return
    }
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
    const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
    if (!supabaseUrl || !publishableKey) {
      setNetworkApiStatus('API configuration missing')
      return
    }
    const controller = new AbortController()
    setNetworkApiStatus('Checking API…')
    const endpoint = `${supabaseUrl.replace(/\\/+$/, '')}/functions/v1/tikora-network-api/v1/me`
    fetch(endpoint, {
      method: 'GET',
      headers: {
        authorization: `Bearer ${session.access_token}`,
        apikey: publishableKey,
        accept: 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    }).then(async response => {
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error || 'network_api_unavailable')
      if (payload?.authenticated !== true || payload?.user?.id !== session.user.id) {
        throw new Error('network_api_identity_mismatch')
      }
      setNetworkApiStatus('Authenticated')
    }).catch(error => {
      if (error?.name === 'AbortError') return
      setNetworkApiStatus(error?.message === 'invalid_or_expired_session' ? 'Session expired' : 'Unavailable')
    })
    return () => controller.abort()
  }, [session?.access_token, session?.user.id])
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
      <header className="tn-header"><div className="tn-header-title"><button type="button" className="tn-mobile-menu" aria-label="Open network navigation" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>☰</button><span className="tn-mobile-brand">TIKORA NETWORK</span><span className="tn-breadcrumb">Network Hub / <b>{current.label}</b></span></div><div className="tn-header-actions"><span className="tn-session"><i/> Shared TIKORA session · API {networkApiStatus} · {standaloneStatus}</span><button type="button" className="tn-button tn-standalone-button" onClick={openStandalone}>Open standalone</button><button type="button" className="tn-button tn-refresh-button" onClick={() => showNotice('Dashboard refreshed. Live network telemetry requires a paired gateway agent.')}>↻ Refresh</button><button type="button" className="tn-button tn-primary" onClick={() => go('gateway')}>＋ Pair gateway</button><button type="button" className="tn-button tn-close" onClick={onClose}>Back to TIKORA</button></div></header>
      <div className="tn-content">
        {notice && <div className="tn-notice" role="status">{notice}</div>}
        {page === 'overview' && <>
          <div className="tn-heading"><div><span className="tn-eyebrow">UNIFIED NETWORK INTELLIGENCE</span><h1>Network overview</h1><p>Your wired and wireless environment, in one command center.</p></div><span className="tn-mode-pill">● API {networkApiStatus} · gateway not paired</span></div>
          <div className="tn-metrics"><Metric label="Network status" value="Awaiting gateway" foot="Dashboard operational" icon="◈"/><Metric label="Connected devices" value="—" foot="Discovery not connected" icon="▦"/><Metric label="Download throughput" value="— Mbps" foot="Live telemetry unavailable" icon="↓"/><Metric label="Upload throughput" value="— Mbps" foot="Live telemetry unavailable" icon="↑"/></div>
          <div className="tn-overview-grid">
            <article className="tn-panel"><div className="tn-panel-head"><div><b>Network topology</b><small>Logical overview · live nodes appear after gateway pairing</small></div><span className="tn-warning">Not paired</span></div><div className="tn-topology"><svg viewBox="0 0 640 260" role="img" aria-label="Logical network topology from internet to gateway, ethernet and Wi-Fi"><path d="M320 52V95M320 137V172H155V199M320 172H485V199" className="tn-link"/><path d="M155 229V246H70M155 229V246H240M485 229V246H405M485 229V246H565" className="tn-link tn-link-alt"/><g><rect x="266" y="12" width="108" height="40" rx="10"/><text x="320" y="30">INTERNET</text><text className="sub" x="320" y="43">WAN / ISP</text></g><g className="core"><rect x="262" y="95" width="116" height="42" rx="10"/><text x="320" y="114">GATEWAY</text><text className="sub" x="320" y="127">Router / Firewall</text></g><g><rect x="96" y="199" width="118" height="40" rx="10"/><text x="155" y="217">ETHERNET</text><text className="sub" x="155" y="230">Switch / LAN</text></g><g><rect x="426" y="199" width="118" height="40" rx="10"/><text x="485" y="217">WIRELESS</text><text className="sub" x="485" y="230">Access point</text></g><circle cx="70" cy="246" r="5"/><circle cx="240" cy="246" r="5"/><circle cx="405" cy="246" r="5"/><circle cx="565" cy="246" r="5"/></svg><div className="tn-legend"><span>● Logical component</span><span>Dashed links are intended network paths</span></div></div></article>
            <article className="tn-panel"><div className="tn-panel-head"><div><b>Service readiness</b><small>Module and integration status</small></div></div><div className="tn-service-list">{[['WAN & internet','Gateway required'],['Ethernet & switching','Agent required'],['Wi-Fi management','Compatible access point required'],['Security workspace','Policy workspace ready'],['Network laboratory','Simulation ready']].map(([name,desc],i)=><div className="tn-service" key={name}><span className="tn-service-icon">{['⌁','▤','◉','⬡','⌘'][i]}</span><span><b>{name}</b><small>{desc}</small></span><em className={i<3?'pending':''}>{i<3?'Pending':'Ready'}</em></div>)}</div></article>
          </div>
          <div className="tn-panel tn-lower"><div className="tn-panel-head"><div><b>Platform capabilities</b><small>One workspace for wired, wireless and virtual networking</small></div><button type="button" className="tn-link-button" onClick={() => go('gateway')}>Connect hardware →</button></div><div className="tn-modules">{modules.map((item,i)=><ModuleCard item={item} key={item.title} onOpen={() => go((['internet','ethernet','wireless','security','routing','performance'] as NetworkPage[])[i])}/>)}</div></div>
        </>}
        {page !== 'overview' && page !== 'settings' && <><div className="tn-heading"><div><span className="tn-eyebrow">TIKORA NETWORK / OPERATIONS</span><h1>{current.label}</h1><p>Configure, monitor and manage supported networking infrastructure.</p></div></div>{page === 'lab' && <div className="tn-panel tn-lab"><div className="tn-panel-head"><div><b>Virtual network laboratory</b><small>Simulation is isolated from live hardware.</small></div><button className="tn-button tn-primary" onClick={() => setLabMode(!labMode)}>{labMode?'Exit simulation':'Start simulation'}</button></div><div className="tn-lab-canvas"><div className="tn-lab-node">☁<small>Internet</small></div><span>······</span><div className="tn-lab-node">◈<small>Virtual router</small></div><span>······</span><div className="tn-lab-node">▤<small>Switch</small></div><span>······</span><div className="tn-lab-node">◉<small>Access point</small></div></div><p>{labMode?'Simulation mode is active. No live network settings are being changed.':'Start a safe topology preview to explore the virtual components.'}</p></div>}
          {page !== 'lab' && page !== 'gateway' && <div className="tn-notice">Live {current.label.toLowerCase()} operations are not connected yet. Pair a supported gateway or compatible hardware adapter to enable verified device discovery, telemetry and configuration.</div>}
          {page === 'gateway' ? <div className="tn-panel tn-gateway"><div className="tn-panel-head"><div><b>Secure gateway pairing</b><small>Local agent · compatible hardware · least-privilege access</small></div><span className="tn-warning">Not connected</span></div><div className="tn-gateway-steps"><div><b>01 · Install</b><p>Install the read-only Node.js gateway agent from the Tikora Network repository on a device you control. This milestone discovers local interfaces only.</p></div><div><b>02 · Authorize</b><p>Pair with a short-lived code using your existing TIKORA identity.</p></div><div><b>03 · Review</b><p>Inspect detected interfaces and choose read-only or approved control capabilities.</p></div><div><b>04 · Operate</b><p>Preview changes, confirm them and retain an audit and rollback record.</p></div></div><p className="tn-muted">The gateway agent and hardware adapters are a subsequent engineering phase. This screen does not claim a physical modem, router, Wi-Fi radio or Ethernet interface is already controlled.</p></div> : page !== 'lab' && <div className="tn-modules tn-modules-page">{modules.map(item=><ModuleCard key={item.title} item={item} onOpen={() => showNotice(item.title+' requires a compatible gateway adapter; no live configuration was changed.')}/>)}</div>}
        </>}
        {page === 'settings' && <div className="tn-panel tn-settings"><h2>Workspace & identity</h2><p>Integrated TIKORA Network uses your existing TIKORA account and authenticated session. No separate Network Hub account or second sign-in is created.</p><div><b>Account</b><span>{session?.user.email || 'TIKORA authenticated user'}</span></div><div><b>Authentication</b><span>Shared TIKORA Supabase session</span></div><div><b>Operating mode</b><span>Ethernet + wireless balanced</span></div></div>}
        <footer className="tn-footer">TIKORA NETWORK <span>·</span> Secure control plane <span>·</span> Live operations require compatible hardware</footer>
      </div>
    </main>
  </section>
}
