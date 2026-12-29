import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './tikora-vision.css'

type Props = {
  session: Session | null
  onClose: () => void
  onOpenNetwork: () => void
}
type Workspace = { id: string; name: string }
type CameraState = 'discovered' | 'online' | 'offline' | 'degraded' | 'disabled' | 'retired'
type VisionCamera = {
  id: string
  name: string
  manufacturer: string | null
  model: string | null
  source_protocol: string
  state: CameraState
  location_label: string | null
  capabilities: Record<string, unknown>
  last_seen_at: string | null
}
type VisionSensor = {
  id: string
  name: string
  sensor_kind: string
  transport: string
  state: string
  camera_id: string | null
  last_event_at: string | null
  last_seen_at: string | null
}
type VisionEvent = {
  id: string
  event_type: string
  severity: string
  occurred_at: string
  camera_id: string | null
  sensor_id: string | null
  details: Record<string, unknown>
}
type VisionRecording = {
  id: string
  recording_key: string
  status: string
  storage_backend: string
  started_at: string
  ended_at: string | null
  duration_seconds: number | null
  size_bytes: number | null
  camera_id: string | null
}
type VisionGateway = {
  id: string
  name: string
  status: 'pending' | 'active' | 'offline' | 'revoked'
  operating_system: string | null
  agent_version: string | null
  capabilities: Record<string, unknown>
  paired_at: string | null
  last_seen_at: string | null
}
type VisionLayout = {
  id: string
  name: string
  grid_columns: number
  layout_config: { cameraIds?: string[] } & Record<string, unknown>
  is_default: boolean
  updated_at: string
}
type ViewPreset = { columns: number; label: string; detail: string }
const viewPresets: ViewPreset[] = [
  { columns: 1, label: '1 camera', detail: 'Single focus' },
  { columns: 2, label: '4 cameras', detail: '2 × 2 wall' },
  { columns: 3, label: '9 cameras', detail: '3 × 3 wall' },
  { columns: 4, label: '16 cameras', detail: '4 × 4 wall' },
]
const emptyCapabilities = 'No verified camera capabilities have been reported yet.'
const supabaseClient = supabase as unknown as SupabaseClient | null

function safeLabel(value: string | null | undefined, fallback = 'Not reported') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}
function formatTime(value: string | null | undefined) {
  if (!value || !Number.isFinite(Date.parse(value))) return '—'
  return new Date(value).toLocaleString()
}
function formatBytes(value: number | null | undefined) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return '—'
  if (value < 1_000_000) return Math.round(value / 1000) + ' KB'
  return (value / 1_000_000_000 >= 1 ? (value / 1_000_000_000).toFixed(2) + ' GB' : (value / 1_000_000).toFixed(1) + ' MB')
}
function isMissingVisionSchema(error: { code?: string; message?: string } | null | undefined) {
  const message = (error?.message ?? '').toLowerCase()
  return error?.code === '42P01' || error?.code === 'PGRST205' ||
    message.includes('could not find the table') || message.includes('relation') && message.includes('does not exist')
}
function humanize(value: string | null | undefined) {
  return safeLabel(value, 'Unknown').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}
function capabilityEnabled(capabilities: Record<string, unknown> | null | undefined, key: string) {
  return capabilities?.[key] === true
}
function stateClass(state: string | null | undefined) {
  return ['online', 'ready', 'triggered', 'active'].includes(state ?? '') ? 'is-online'
    : ['degraded', 'warning', 'processing'].includes(state ?? '') ? 'is-warning'
      : ['critical', 'fault', 'failed'].includes(state ?? '') ? 'is-critical' : 'is-muted'
}

export default function TikoraVisionFeature({ session, onClose, onOpenNetwork }: Props) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [workspaceId, setWorkspaceId] = useState('')
  const [cameras, setCameras] = useState<VisionCamera[]>([])
  const [sensors, setSensors] = useState<VisionSensor[]>([])
  const [events, setEvents] = useState<VisionEvent[]>([])
  const [recordings, setRecordings] = useState<VisionRecording[]>([])
  const [layouts, setLayouts] = useState<VisionLayout[]>([])
  const [gateways, setGateways] = useState<VisionGateway[]>([])
  const [selectedCameraId, setSelectedCameraId] = useState('')
  const [selectedCameraIds, setSelectedCameraIds] = useState<string[]>([])
  const [selectedLayoutId, setSelectedLayoutId] = useState('')
  const [columns, setColumns] = useState(2)
  const [layoutName, setLayoutName] = useState('My camera wall')
  const [gatewayName, setGatewayName] = useState('TIKORA Vision Gateway')
  const [pairingCode, setPairingCode] = useState('')
  const [pairingExpiresAt, setPairingExpiresAt] = useState('')
  const [pairingBusy, setPairingBusy] = useState(false)
  const [revokingGatewayId, setRevokingGatewayId] = useState('')
  const [workspaceLoading, setWorkspaceLoading] = useState(true)
  const [inventoryLoading, setInventoryLoading] = useState(false)
  const [savingLayout, setSavingLayout] = useState(false)
  const [schemaReady, setSchemaReady] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [lastRefresh, setLastRefresh] = useState<string | null>(null)
  const [activeSection, setActiveSection] = useState('tv-overview')

  const navigateToSection = useCallback((sectionId: string) => {
    setActiveSection(sectionId)
  }, [])

  const selectedCamera = useMemo(
    () => cameras.find((camera) => camera.id === selectedCameraId) ?? null,
    [cameras, selectedCameraId],
  )
  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === workspaceId) ?? null,
    [workspaces, workspaceId],
  )
  const counts = useMemo(() => ({
    total: cameras.length,
    online: cameras.filter((camera) => camera.state === 'online').length,
    offline: cameras.filter((camera) => ['offline', 'degraded', 'disabled'].includes(camera.state)).length,
    sensors: sensors.length,
    alerts: events.filter((event) => ['warning', 'critical'].includes(event.severity)).length,
    readyRecordings: recordings.filter((recording) => recording.status === 'ready').length,
  }), [cameras, sensors, events, recordings])
  const slots = useMemo(
    () => Array.from({ length: columns * columns }, (_, index) => index),
    [columns],
  )

  const loadWorkspaces = useCallback(async () => {
    if (!session?.user.id || !supabaseClient) {
      setWorkspaces([])
      setWorkspaceId('')
      setWorkspaceLoading(false)
      return
    }
    setWorkspaceLoading(true)
    setError('')
    try {
      const { data, error: queryError } = await supabaseClient
        .from('tikora_network_workspaces')
        .select('id,name')
        .order('created_at', { ascending: true })
      if (queryError) throw queryError
      const rows = (data ?? []) as Workspace[]
      setWorkspaces(rows)
      setWorkspaceId((previous) => previous && rows.some((item) => item.id === previous)
        ? previous : rows[0]?.id ?? '')
    } catch (queryError) {
      setError(queryError instanceof Error ? queryError.message : 'TIKORA workspaces could not be loaded.')
    } finally {
      setWorkspaceLoading(false)
    }
  }, [session?.user.id])

  const loadInventory = useCallback(async (targetWorkspaceId: string) => {
    if (!session?.user.id || !targetWorkspaceId || !supabaseClient) return
    setInventoryLoading(true)
    setError('')
    try {
      const [gatewayResult, cameraResult, sensorResult, eventResult, recordingResult, layoutResult] = await Promise.all([
        supabaseClient.from('tikora_vision_gateways')
          .select('id,name,status,operating_system,agent_version,capabilities,paired_at,last_seen_at')
          .eq('workspace_id', targetWorkspaceId)
          .order('created_at', { ascending: false }),
        supabaseClient.from('tikora_vision_cameras')
          .select('id,name,manufacturer,model,source_protocol,state,location_label,capabilities,last_seen_at')
          .eq('workspace_id', targetWorkspaceId)
          .neq('state', 'retired')
          .order('name', { ascending: true }),
        supabaseClient.from('tikora_vision_sensors')
          .select('id,name,sensor_kind,transport,state,camera_id,last_event_at,last_seen_at')
          .eq('workspace_id', targetWorkspaceId)
          .order('name', { ascending: true }),
        supabaseClient.from('tikora_vision_events')
          .select('id,event_type,severity,occurred_at,camera_id,sensor_id,details')
          .eq('workspace_id', targetWorkspaceId)
          .order('occurred_at', { ascending: false })
          .limit(30),
        supabaseClient.from('tikora_vision_recordings')
          .select('id,recording_key,status,storage_backend,started_at,ended_at,duration_seconds,size_bytes,camera_id')
          .eq('workspace_id', targetWorkspaceId)
          .order('started_at', { ascending: false })
          .limit(50),
        supabaseClient.from('tikora_vision_layouts')
          .select('id,name,grid_columns,layout_config,is_default,updated_at')
          .eq('workspace_id', targetWorkspaceId)
          .eq('owner_user_id', session.user.id)
          .order('updated_at', { ascending: false }),
      ])
      const firstError = gatewayResult.error ?? cameraResult.error ?? sensorResult.error ?? eventResult.error ??
        recordingResult.error ?? layoutResult.error
      if (firstError) {
        if (isMissingVisionSchema(firstError)) {
          setSchemaReady(false)
          setGateways([])
          setCameras([])
          setSensors([])
          setEvents([])
          setRecordings([])
          setLayouts([])
          setError('The TIKORA Vision database migration has not been deployed to this environment yet.')
          return
        }
        throw firstError
      }
      setSchemaReady(true)
      setGateways((gatewayResult.data ?? []) as VisionGateway[])
      const cameraRows = (cameraResult.data ?? []) as VisionCamera[]
      setCameras(cameraRows)
      setSensors((sensorResult.data ?? []) as VisionSensor[])
      setEvents((eventResult.data ?? []) as VisionEvent[])
      setRecordings((recordingResult.data ?? []) as VisionRecording[])
      const layoutRows = (layoutResult.data ?? []) as VisionLayout[]
      setLayouts(layoutRows)
      setSelectedCameraId((previous) => previous && cameraRows.some((camera) => camera.id === previous)
        ? previous : cameraRows[0]?.id ?? '')
      setLastRefresh(new Date().toISOString())
    } catch (queryError) {
      setError(queryError instanceof Error ? queryError.message : 'Camera inventory could not be loaded.')
    } finally {
      setInventoryLoading(false)
    }
  }, [session?.user.id])

  useEffect(() => { void loadWorkspaces() }, [loadWorkspaces])

  useEffect(() => {
    if (!workspaceId) {
      setGateways([])
      setCameras([])
      setSensors([])
      setEvents([])
      setRecordings([])
      setLayouts([])
      setSchemaReady(false)
      return
    }
    void loadInventory(workspaceId)
  }, [workspaceId, loadInventory])

  useEffect(() => {
    if (!workspaceId || !supabaseClient) return
    const channel = supabaseClient.channel('tikora-vision-workspace-' + workspaceId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_vision_gateways', filter: 'workspace_id=eq.' + workspaceId }, () => { void loadInventory(workspaceId) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_vision_cameras', filter: 'workspace_id=eq.' + workspaceId }, () => { void loadInventory(workspaceId) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_vision_sensors', filter: 'workspace_id=eq.' + workspaceId }, () => { void loadInventory(workspaceId) })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'tikora_vision_events', filter: 'workspace_id=eq.' + workspaceId }, () => { void loadInventory(workspaceId) })
      .subscribe()
    return () => { void supabaseClient.removeChannel(channel) }
  }, [workspaceId, loadInventory])

  const applySavedLayout = (layoutId: string) => {
    setSelectedLayoutId(layoutId)
    const layout = layouts.find((item) => item.id === layoutId)
    if (!layout) return
    const safeColumns = Math.max(1, Math.min(4, Number(layout.grid_columns) || 2))
    const ids = Array.isArray(layout.layout_config?.cameraIds)
      ? layout.layout_config.cameraIds.filter((id): id is string => typeof id === 'string').slice(0, safeColumns * safeColumns)
      : []
    setColumns(safeColumns)
    setSelectedCameraIds(ids)
  }

  const saveLayout = async () => {
    if (!session?.user.id || !workspaceId || !supabaseClient || !schemaReady || savingLayout) return
    const name = layoutName.trim()
    if (!name || name.length > 80) {
      setNotice('Enter a layout name between 1 and 80 characters.')
      return
    }
    setSavingLayout(true)
    setNotice('')
    try {
      const safeIds = selectedCameraIds.slice(0, columns * columns)
        .filter((id) => cameras.some((camera) => camera.id === id))
      const { data, error: saveError } = await supabaseClient.from('tikora_vision_layouts')
        .insert({
          workspace_id: workspaceId,
          owner_user_id: session.user.id,
          name,
          grid_columns: columns,
          layout_config: { cameraIds: safeIds },
        })
        .select('id,name,grid_columns,layout_config,is_default,updated_at')
        .single()
      if (saveError) throw saveError
      const saved = data as VisionLayout
      setLayouts((current) => [saved, ...current.filter((item) => item.id !== saved.id)])
      setSelectedLayoutId(saved.id)
      setNotice('Camera-wall layout saved to your TIKORA account.')
    } catch (saveError) {
      setNotice(saveError instanceof Error ? saveError.message : 'The camera-wall layout could not be saved.')
    } finally {
      setSavingLayout(false)
    }
  }

  const chooseCameraForSlot = (index: number, cameraId: string) => {
    setSelectedCameraIds((current) => {
      const next = [...current]
      next[index] = cameraId
      return next
    })
    if (cameraId) setSelectedCameraId(cameraId)
    setSelectedLayoutId('')
  }

  const openCamera = (cameraId: string) => setSelectedCameraId(cameraId)


  const createPairingCode = async () => {
    if (!workspaceId || !supabaseClient || pairingBusy) return
    const name = gatewayName.trim()
    if (!name || name.length > 100) {
      setNotice('Enter a gateway name between 1 and 100 characters.')
      return
    }
    setPairingBusy(true)
    setNotice('')
    setError('')
    try {
      const { data, error: invokeError } = await supabaseClient.functions.invoke(
        'tikora-vision-gateway/v1/workspaces/' + workspaceId + '/pairing-sessions',
        { body: { name } },
      )
      if (invokeError) throw invokeError
      if (!data?.pairing_code || !data?.expires_at) throw new Error('The Vision gateway enrollment service returned an incomplete response.')
      setPairingCode(String(data.pairing_code))
      setPairingExpiresAt(String(data.expires_at))
      setNotice('One-time gateway pairing code created. It expires in five minutes.')
    } catch (pairError) {
      setError(pairError instanceof Error ? pairError.message : 'A Vision gateway pairing code could not be created.')
    } finally {
      setPairingBusy(false)
    }
  }

  const copyPairingCode = async () => {
    if (!pairingCode) return
    try {
      await navigator.clipboard.writeText(pairingCode)
      setNotice('One-time pairing code copied.')
    } catch {
      setNotice('Clipboard access is unavailable. Select and copy the pairing code manually.')
    }
  }

  const revokeGateway = async (gatewayId: string) => {
    if (!workspaceId || !supabaseClient || revokingGatewayId) return
    setRevokingGatewayId(gatewayId)
    setNotice('')
    try {
      const { error: revokeError } = await supabaseClient.rpc('tikora_vision_revoke_gateway', {
        p_workspace_id: workspaceId,
        p_gateway_id: gatewayId,
        p_reason: 'Revoked from TIKORA Vision control centre',
      })
      if (revokeError) throw revokeError
      setNotice('Vision gateway revoked. Its signed requests can no longer be accepted.')
      await loadInventory(workspaceId)
    } catch (revokeError) {
      setNotice(revokeError instanceof Error ? revokeError.message : 'Gateway revocation failed.')
    } finally {
      setRevokingGatewayId('')
    }
  }

  const refreshAll = async () => {
    await loadWorkspaces()
    if (workspaceId) await loadInventory(workspaceId)
  }

  return (
    <section className="tv-shell" aria-label="TIKORA Vision security control centre">
      <aside className="tv-sidebar">
        <div className="tv-brand">
          <span className="tv-brand-mark" aria-hidden="true">V</span>
          <span><b>TIKORA VISION</b><small>SECURITY OPERATIONS</small></span>
        </div>
        <div className="tv-sidebar-label">CONTROL ROOM</div>
        <nav className="tv-sidebar-nav" aria-label="Vision sections">
          <button type="button" className={activeSection === 'tv-overview' ? 'active' : ''} aria-current={activeSection === 'tv-overview' ? 'page' : undefined} onClick={() => navigateToSection('tv-overview')}><span>▦</span>Overview</button>
          <button type="button" className={activeSection === 'tv-camera-wall' ? 'active' : ''} aria-current={activeSection === 'tv-camera-wall' ? 'page' : undefined} onClick={() => navigateToSection('tv-camera-wall')}><span>◫</span>Live camera wall</button>
          <button type="button" className={activeSection === 'tv-sensors' ? 'active' : ''} aria-current={activeSection === 'tv-sensors' ? 'page' : undefined} onClick={() => navigateToSection('tv-sensors')}><span>⌁</span>Sensors & automation</button>
          <button type="button" className={activeSection === 'tv-events' ? 'active' : ''} aria-current={activeSection === 'tv-events' ? 'page' : undefined} onClick={() => navigateToSection('tv-events')}><span>◉</span>Events & alerts</button>
          <button type="button" className={activeSection === 'tv-recordings' ? 'active' : ''} aria-current={activeSection === 'tv-recordings' ? 'page' : undefined} onClick={() => navigateToSection('tv-recordings')}><span>▣</span>Recording library</button>
          <button type="button" className={activeSection === 'tv-device-readiness' ? 'active' : ''} aria-current={activeSection === 'tv-device-readiness' ? 'page' : undefined} onClick={() => navigateToSection('tv-device-readiness')}><span>⛓</span>Device readiness</button>
          <button type="button" className={activeSection === 'tv-gateways' ? 'active' : ''} aria-current={activeSection === 'tv-gateways' ? 'page' : undefined} onClick={() => navigateToSection('tv-gateways')}><span>⌘</span>Gateways</button>
        </nav>
        <div className="tv-sidebar-spacer" />
        <div className="tv-security-note">
          <span className="tv-security-icon">⬡</span>
          <b>Private by design</b>
          <p>Camera credentials and raw stream URLs stay on a trusted local gateway, never in the browser.</p>
        </div>
        <button className="tv-sidebar-back" type="button" onClick={onClose}>← Back to TIKORA</button>
      </aside>

      <main className="tv-main">
        <header className="tv-topbar">
          <div className="tv-topbar-title">
            <span className="tv-mobile-mark">V</span>
            <div><small>SECURITY / WORKSPACE</small><b>{safeLabel(selectedWorkspace?.name, 'Select a workspace')}</b></div>
          </div>
          <div className="tv-topbar-actions">
            <span className="tv-protected-pill"><i /> TIKORA session protected</span>
            <button type="button" className="tv-quiet-button" onClick={() => void refreshAll()} disabled={workspaceLoading || inventoryLoading}>↻ Refresh</button>
            <button type="button" className="tv-quiet-button" onClick={onClose}>Close</button>
          </div>
        </header>

        <div className="tv-content" data-active-section={activeSection}>
          {activeSection !== 'tv-overview' && <div className="tv-page-heading"><div className="tv-eyebrow">TIKORA VISION / CONTROL ROOM</div><h1>{({
            'tv-camera-wall': 'Live camera wall',
            'tv-sensors': 'Sensors & automation',
            'tv-events': 'Events & alerts',
            'tv-recordings': 'Recording library',
            'tv-device-readiness': 'Device readiness',
            'tv-gateways': 'Gateways',
          }[activeSection] ?? 'Overview')}{'}'}</h1></div>}
          <div className="tv-hero tv-overview-only">
            <div>
              <div className="tv-eyebrow">UNIFIED SECURITY PLATFORM</div>
              <h1>Vision Control Centre</h1>
              <p>One secure workspace for cameras, sensors, events, recordings and independent monitoring layouts.</p>
            </div>
            <div className="tv-hero-actions">
              <label className="tv-workspace-select">
                <span>WORKSPACE</span>
                <select aria-label="Select security workspace" value={workspaceId} onChange={(event) => setWorkspaceId(event.target.value)} disabled={workspaceLoading || workspaces.length === 0}>
                  {workspaces.length === 0 && <option value="">No workspaces available</option>}
                  {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
                </select>
              </label>
              <button className="tv-primary-button" type="button" onClick={onOpenNetwork}>Gateway management ↗</button>
            </div>
          </div>

          {error && <div className="tv-alert tv-alert-warning" role="status"><b>Action required</b><span>{error}</span></div>}
          {notice && <div className="tv-alert tv-alert-success" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}

          {!workspaceLoading && workspaces.length === 0 && (
            <section className="tv-panel tv-empty-workspace tv-overview-only">
              <div className="tv-empty-icon">⌂</div>
              <div><h2>Create your security workspace</h2><p>TIKORA Vision shares your existing TIKORA Network workspace and permissions. Create a workspace there first, then return here.</p></div>
              <button type="button" className="tv-primary-button" onClick={onOpenNetwork}>Open TIKORA Network ↗</button>
            </section>
          )}


          <section className="tv-panel tv-gateway-panel" id="tv-gateways">
            <div className="tv-panel-heading">
              <div><small>TRUSTED SITE CONNECTIVITY</small><h2>Vision gateways</h2><p>Pair a CCTV-capable computer or NVR agent. These are separate from TIKORA Network host-telemetry gateways.</p></div>
              <span className="tv-section-count">{gateways.length} registered</span>
            </div>
            <div className="tv-gateway-enrollment">
              <label><span>GATEWAY NAME</span><input value={gatewayName} onChange={(event) => setGatewayName(event.target.value)} maxLength={100} placeholder="Security office gateway"/></label>
              <button className="tv-primary-button" type="button" onClick={() => void createPairingCode()} disabled={!workspaceId || !schemaReady || pairingBusy}>
                {pairingBusy ? 'Creating code…' : '＋ Create one-time pairing code'}
              </button>
            </div>
            {pairingCode && <div className="tv-pairing-code" role="status">
              <div><small>ONE-TIME PAIRING CODE · EXPIRES {formatTime(pairingExpiresAt)}</small><strong>{pairingCode}</strong><p>Keep this code private. It can only be claimed once and expires automatically.</p></div>
              <button type="button" onClick={() => void copyPairingCode()}>Copy code</button>
            </div>}
            {gateways.length ? <div className="tv-gateway-list">{gateways.map((gateway) => (
              <article key={gateway.id}>
                <span className="tv-gateway-icon">⛓</span>
                <div><b>{gateway.name}</b><small>{safeLabel(gateway.operating_system, 'OS not reported')} · {safeLabel(gateway.agent_version, 'Agent version unknown')} · Last seen {formatTime(gateway.last_seen_at)}</small></div>
                <span className={'tv-state-pill ' + stateClass(gateway.status)}>{humanize(gateway.status)}</span>
                {gateway.status !== 'revoked' && <button type="button" onClick={() => void revokeGateway(gateway.id)} disabled={revokingGatewayId === gateway.id}>{revokingGatewayId === gateway.id ? 'Revoking…' : 'Revoke'}</button>}
              </article>
            ))}</div> : <p className="tv-inline-empty">No CCTV gateways have been paired with this workspace.</p>}
            <p className="tv-gateway-footnote">Gateway credentials stay on the paired site computer. Revocation blocks future signed requests. Pairing requires an owner or administrator.</p>
          </section>

          <section className="tv-metrics tv-overview-only" aria-label="Security inventory summary">
            <article className="tv-metric-card"><div><span className="tv-metric-icon">◉</span><small>CAMERAS REGISTERED</small></div><strong>{inventoryLoading ? '—' : counts.total}</strong><span className="tv-metric-foot">Verified gateway inventory</span></article>
            <article className="tv-metric-card"><div><span className="tv-metric-icon tv-icon-green">●</span><small>CAMERAS ONLINE</small></div><strong>{inventoryLoading ? '—' : counts.online}</strong><span className="tv-metric-foot">Live status reported by gateway</span></article>
            <article className="tv-metric-card"><div><span className="tv-metric-icon tv-icon-amber">⌁</span><small>SENSORS</small></div><strong>{inventoryLoading ? '—' : counts.sensors}</strong><span className="tv-metric-foot">Photocell, motion and more</span></article>
            <article className="tv-metric-card"><div><span className="tv-metric-icon tv-icon-red">!</span><small>ATTENTION EVENTS</small></div><strong>{inventoryLoading ? '—' : counts.alerts}</strong><span className="tv-metric-foot">Warnings and critical events</span></article>
          </section>

          <section className="tv-panel tv-readiness-banner" id="tv-device-readiness">
            <span className="tv-readiness-mark">!</span>
            <div><b>{schemaReady ? 'Camera media gateway not connected' : 'Vision camera service is not provisioned yet'}</b>
              <p>{schemaReady
                ? 'Inventory metadata is available, but live media, talkback, PTZ and recording playback remain disabled until a dedicated Vision gateway and authenticated media router are deployed and tested with physical cameras.'
                : 'The camera inventory migration and Vision media service must be deployed before devices can appear. Existing TIKORA Network gateways currently report host telemetry only; they are not CCTV gateways.'}</p>
            </div>
            <span className="tv-readiness-state">MEDIA OFFLINE</span>
          </section>

          <section className="tv-section" id="tv-camera-wall">
            <div className="tv-section-heading">
              <div><div className="tv-eyebrow">LIVE MONITORING</div><h2>Camera wall</h2><p>Independent camera tiles with saved 1, 4, 9 and 16-view layouts.</p></div>
              <div className="tv-wall-tools">
                <label className="tv-layout-select"><span>LAYOUT</span><select aria-label="Saved camera-wall layout" value={selectedLayoutId} onChange={(event) => applySavedLayout(event.target.value)}><option value="">Choose saved layout</option>{layouts.map((layout) => <option key={layout.id} value={layout.id}>{layout.name}</option>)}</select></label>
                <div className="tv-layout-presets" aria-label="Camera wall size">
                  {viewPresets.map((preset) => <button type="button" key={preset.columns} className={columns === preset.columns ? 'selected' : ''} onClick={() => { setColumns(preset.columns); setSelectedLayoutId('') }} aria-pressed={columns === preset.columns} title={preset.detail}>{preset.label}</button>)}
                </div>
              </div>
            </div>
            <div className="tv-wall-toolbar">
              <span><i className={schemaReady ? 'tv-dot tv-dot-muted' : 'tv-dot tv-dot-amber'} />{schemaReady ? 'No authenticated media session' : 'Waiting for Vision camera service'}</span>
              <div><input aria-label="New layout name" value={layoutName} onChange={(event) => setLayoutName(event.target.value)} maxLength={80} placeholder="Layout name"/><button type="button" onClick={() => void saveLayout()} disabled={!schemaReady || savingLayout || !workspaceId}>{savingLayout ? 'Saving…' : '＋ Save layout'}</button></div>
            </div>
            <div className="tv-camera-grid" style={{ gridTemplateColumns: 'repeat(' + columns + ', minmax(0, 1fr))' }}>
              {slots.map((slot) => {
                const chosenId = selectedCameraIds[slot] ?? (slot === 0 ? selectedCameraId : '')
                const camera = cameras.find((item) => item.id === chosenId)
                return (
                  <article className={'tv-camera-tile' + (camera?.id === selectedCameraId ? ' is-selected' : '')} key={slot}>
                    <button type="button" className="tv-camera-preview" onClick={() => camera && openCamera(camera.id)} disabled={!camera} aria-label={camera ? 'Open ' + camera.name : 'Empty camera slot'}>
                      <span className="tv-camera-frame-icon">◉</span>
                      <b>{camera ? camera.name : 'Camera slot ' + (slot + 1)}</b>
                      <small>{camera ? 'No authorised video stream' : 'Awaiting camera registration'}</small>
                      <span className="tv-feed-state"><i /> {camera ? humanize(camera.state) : 'NOT CONNECTED'}</span>
                    </button>
                    <div className="tv-camera-tile-footer">
                      <select aria-label={'Assign camera to tile ' + (slot + 1)} value={chosenId} onChange={(event) => chooseCameraForSlot(slot, event.target.value)}>
                        <option value="">Select camera</option>
                        {cameras.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
                      </select>
                      <span>{camera ? safeLabel(camera.location_label, 'Location not set') : 'Unassigned'}</span>
                    </div>
                  </article>
                )
              })}
            </div>
            {cameras.length === 0 && schemaReady && <p className="tv-inline-empty">No cameras have been registered by a Vision gateway in this workspace.</p>}
            {!schemaReady && !workspaceLoading && <p className="tv-inline-empty">This is an honest empty state. No sample footage or fabricated camera feeds are shown.</p>}
          </section>

          <div className="tv-lower-grid">
            <section className="tv-panel tv-detail-panel" aria-label="Individual camera controls">
              <div className="tv-panel-heading"><div><small>INDIVIDUAL CAMERA</small><h2>{selectedCamera ? selectedCamera.name : 'Camera details'}</h2></div><span className={'tv-state-pill ' + stateClass(selectedCamera?.state)}>{selectedCamera ? humanize(selectedCamera.state) : 'No selection'}</span></div>
              {selectedCamera ? <>
                <div className="tv-camera-detail-meta">
                  <div><small>Manufacturer / model</small><b>{safeLabel(selectedCamera.manufacturer, 'Unknown')} · {safeLabel(selectedCamera.model, 'Model unavailable')}</b></div>
                  <div><small>Protocol</small><b>{humanize(selectedCamera.source_protocol)}</b></div>
                  <div><small>Location</small><b>{safeLabel(selectedCamera.location_label)}</b></div>
                  <div><small>Last seen</small><b>{formatTime(selectedCamera.last_seen_at)}</b></div>
                </div>
                <div className="tv-control-grid">
                  <button type="button" disabled title="Requires the deployed, authorised media gateway and a camera microphone and speaker."><span>♬</span><b>Talk / listen</b><small>Two-way audio</small></button>
                  <button type="button" disabled title="Requires a verified PTZ-capable camera and the Vision control service."><span>✥</span><b>PTZ controls</b><small>Pan, tilt, zoom</small></button>
                  <button type="button" disabled title="Requires an authenticated live stream."><span>◫</span><b>Full-screen feed</b><small>Independent screen</small></button>
                  <button type="button" disabled title="Requires an authorised recording and playback service."><span>▣</span><b>Playback</b><small>Recording timeline</small></button>
                </div>
                <div className="tv-capability-list"><b>Reported device capabilities</b>
                  <div>{[['supportsPTZ','PTZ'],['audioInput','Microphone'],['audioOutput','Speaker'],['supportsRecording','Recording'],['motionEvents','Motion events']].map(([key,label]) => <span key={key} className={capabilityEnabled(selectedCamera.capabilities,key) ? 'available' : ''}><i />{label}</span>)}</div>
                  <p>{emptyCapabilities}</p>
                </div>
              </> : <div className="tv-detail-empty"><span>◉</span><b>Select a registered camera</b><p>Each camera will have its own detail page, settings and permission-aware controls after a Vision gateway reports it.</p></div>}
            </section>

            <section className="tv-panel tv-sensor-panel" id="tv-sensors">
              <div className="tv-panel-heading"><div><small>ENVIRONMENT & PERIMETER</small><h2>Sensors & automation</h2></div><span className="tv-section-count">{counts.sensors} devices</span></div>
              {sensors.length ? <div className="tv-sensor-list">{sensors.map((sensor) => <article key={sensor.id}><span className="tv-sensor-icon">{sensor.sensor_kind === 'photocell' ? '☼' : sensor.sensor_kind === 'motion' ? '⌁' : '◇'}</span><div><b>{sensor.name}</b><small>{humanize(sensor.sensor_kind)} · {humanize(sensor.transport)}</small></div><span className={'tv-state-pill ' + stateClass(sensor.state)}>{humanize(sensor.state)}</span></article>)}</div>
                : <div className="tv-detail-empty tv-small-empty"><span>⌁</span><b>No sensors registered</b><p>Compatible photocells, PIR, door, beam, smoke, water and other sensors will appear here when a Vision gateway reports them.</p></div>}
              <div className="tv-sensor-note">Automation rules remain inactive until the gateway event engine is installed and validated.</div>
            </section>
          </div>

          <div className="tv-lower-grid tv-bottom-grid">
            <section className="tv-panel" id="tv-events">
              <div className="tv-panel-heading"><div><small>REAL-TIME ACTIVITY</small><h2>Events & alerts</h2></div><span className="tv-section-count">{events.length} recent</span></div>
              {events.length ? <div className="tv-event-list">{events.slice(0,12).map((event) => <article key={event.id}><span className={'tv-event-severity ' + stateClass(event.severity)}>{event.severity === 'critical' ? '!' : '◉'}</span><div><b>{humanize(event.event_type)}</b><small>{formatTime(event.occurred_at)} · {humanize(event.severity)}</small></div></article>)}</div>
                : <div className="tv-inline-empty">No camera or sensor events have been received.</div>}
            </section>
            <section className="tv-panel" id="tv-recordings">
              <div className="tv-panel-heading"><div><small>VIDEO ARCHIVE</small><h2>Recording library</h2></div><span className="tv-section-count">{counts.readyRecordings} ready</span></div>
              {recordings.length ? <div className="tv-recording-list">{recordings.slice(0,10).map((recording) => <article key={recording.id}><span className="tv-recording-icon">▣</span><div><b>{safeLabel(recording.recording_key)}</b><small>{formatTime(recording.started_at)} · {recording.duration_seconds ? Math.round(recording.duration_seconds / 60) + ' min' : 'Duration pending'} · {formatBytes(recording.size_bytes)}</small></div><span className={'tv-state-pill ' + stateClass(recording.status)}>{humanize(recording.status)}</span></article>)}</div>
                : <div className="tv-inline-empty">No recordings are indexed. Video playback is unavailable until private recording storage and signed playback authorisation are deployed.</div>}
            </section>
          </div>

          <footer className="tv-footer tv-overview-only"><span>TIKORA VISION</span><i>•</i> Shared TIKORA identity <i>•</i> Workspace-scoped access <i>•</i> {lastRefresh ? 'Inventory refreshed ' + formatTime(lastRefresh) : 'Awaiting first inventory sync'}</footer>
        </div>
      </main>
    </section>
  )
}
