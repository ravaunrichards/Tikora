import { useEffect, useMemo, useRef, useState } from 'react'
import { useSavedState } from './lib/storage'
import { TikoraIcon3D } from './TikoraIcon3D'
import './gamewave.css'

type GameWaveDockProps = {
  shareActive: boolean
  shareBusy: boolean
  microphoneMuted: boolean
  cameraOff: boolean
  chatVisible: boolean
  layoutPreset: string
  onToggleShare: () => void
  onToggleMicrophone: () => void
  onToggleCamera: () => void
  onToggleChat: () => void
  onOpenGuestLayout: () => void
  onLayoutPresetChange: (layout: string) => void
  onOpenGuests: () => void
  onOpenGameWave: () => void
}

type GamepadSnapshot = { index: number; id: string; buttons: number; axes: number }

export default function GameWaveDock(props: GameWaveDockProps) {
  const [expanded, setExpanded] = useState(false)
  const [controllerMonitoring, setControllerMonitoring] = useSavedState('tikora.gamewave.controller-monitoring.v1', true)
  const layout = props.layoutPreset
  const [dockPosition, setDockPosition] = useSavedState<'bottom' | 'left' | 'right'>('tikora.gamewave.dock-position.v1', 'bottom')
  const [savedDockCoordinates, setSavedDockCoordinates] = useSavedState<{ left: number; top: number } | null>('tikora.gamewave.dock-coordinates.v1', null)
  const [dragCoordinates, setDragCoordinates] = useState<{ left: number; top: number } | null>(null)
  const dragOrigin = useRef<{ pointerId: number; startX: number; startY: number; left: number; top: number } | null>(null)
  const [gamepads, setGamepads] = useState<GamepadSnapshot[]>([])
  const [controllerError, setControllerError] = useState('')

  useEffect(() => {
    if (!controllerMonitoring || typeof navigator === 'undefined' || !('getGamepads' in navigator)) {
      setGamepads([])
      return
    }
    let frame = 0
    let active = true
    const scan = () => {
      if (!active) return
      try {
        const detected = Array.from(navigator.getGamepads?.() ?? [])
          .filter((gamepad): gamepad is Gamepad => Boolean(gamepad && gamepad.connected))
          .map((gamepad) => ({
            index: gamepad.index,
            id: gamepad.id || 'Standard gamepad',
            buttons: gamepad.buttons.length,
            axes: gamepad.axes.length,
          }))
        setGamepads(detected)
        setControllerError('')
      } catch {
        setControllerError('Controller status is unavailable in this browser.')
      }
      frame = window.setTimeout(scan, 500)
    }
    scan()
    const onChange = () => scan()
    window.addEventListener('gamepadconnected', onChange)
    window.addEventListener('gamepaddisconnected', onChange)
    return () => {
      active = false
      window.clearTimeout(frame)
      window.removeEventListener('gamepadconnected', onChange)
      window.removeEventListener('gamepaddisconnected', onChange)
    }
  }, [controllerMonitoring])

  const layoutOptions = useMemo(() => ['Immersive', 'Picture-in-picture', 'Broadcast', 'Multiplayer', 'Custom'], [])
  const activeDockCoordinates = dragCoordinates ?? savedDockCoordinates
  const dockStyle = activeDockCoordinates
    ? { left: activeDockCoordinates.left + 'px', top: activeDockCoordinates.top + 'px', right: 'auto', bottom: 'auto', transform: 'none' as const }
    : undefined
  const moveDockByKeyboard = (deltaX: number, deltaY: number) => {
    const element = document.querySelector<HTMLElement>('.gamewave-dock')
    const rect = element?.getBoundingClientRect()
    const current = activeDockCoordinates ?? { left: rect?.left ?? Math.max(12, window.innerWidth - 360), top: rect?.top ?? Math.max(12, window.innerHeight - 180) }
    const width = element?.offsetWidth ?? 320
    const height = element?.offsetHeight ?? 120
    setSavedDockCoordinates({
      left: Math.max(8, Math.min(window.innerWidth - width - 8, current.left + deltaX)),
      top: Math.max(8, Math.min(window.innerHeight - height - 8, current.top + deltaY)),
    })
    setDragCoordinates(null)
  }

  const handleDockPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return
    const dock = event.currentTarget.closest<HTMLElement>('.gamewave-dock')
    if (!dock) return
    const rect = dock.getBoundingClientRect()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragOrigin.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, left: rect.left, top: rect.top }
  }
  const handleDockPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOrigin.current
    if (!origin || origin.pointerId !== event.pointerId) return
    const dock = event.currentTarget.closest<HTMLElement>('.gamewave-dock')
    if (!dock) return
    setDragCoordinates({
      left: Math.max(8, Math.min(window.innerWidth - dock.offsetWidth - 8, origin.left + event.clientX - origin.startX)),
      top: Math.max(8, Math.min(window.innerHeight - dock.offsetHeight - 8, origin.top + event.clientY - origin.startY)),
    })
  }
  const handleDockPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOrigin.current
    if (!origin || origin.pointerId !== event.pointerId) return
    const dock = event.currentTarget.closest<HTMLElement>('.gamewave-dock')
    if (dock) {
      const left = Math.max(8, Math.min(window.innerWidth - dock.offsetWidth - 8, origin.left + event.clientX - origin.startX))
      const top = Math.max(8, Math.min(window.innerHeight - dock.offsetHeight - 8, origin.top + event.clientY - origin.startY))
      setSavedDockCoordinates({ left, top })
    }
    dragOrigin.current = null
    setDragCoordinates(null)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  const handleDockPointerCancel = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragOrigin.current?.pointerId === event.pointerId) dragOrigin.current = null
    setDragCoordinates(null)
  }
  const handleDockKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    }
    const delta = deltas[event.key]
    if (!delta) return
    event.preventDefault()
    const step = event.shiftKey ? 32 : 12
    moveDockByKeyboard(delta[0] * step, delta[1] * step)
  }
  const controllerLabel = !controllerMonitoring
    ? 'Monitoring off'
    : gamepads.length
      ? gamepads.length + ' connected'
      : 'No controller detected'

  return (
    <section className={'gamewave-dock gamewave-dock-' + dockPosition + (expanded ? ' is-expanded' : ' is-collapsed') + (savedDockCoordinates ? ' is-custom-position' : '')} style={dockStyle} aria-label="GameWave live gaming controls">
      <div className="gamewave-dock-head" role="toolbar" aria-label="Move GameWave control dock" tabIndex={0} onKeyDown={handleDockKeyDown} onPointerDown={handleDockPointerDown} onPointerMove={handleDockPointerMove} onPointerUp={handleDockPointerUp} onPointerCancel={handleDockPointerCancel}>
        <div className="gamewave-brand"><span className="gamewave-brand-mark"><TikoraIcon3D name="gaming" size={30} /></span><span><strong>GAMEWAVE</strong><small>LIVE GAMING CONTROL</small></span></div>
        <div className="gamewave-head-actions">
          <button type="button" className="gamewave-icon-control" onClick={() => { setSavedDockCoordinates(null); setDragCoordinates(null); setDockPosition((value) => value === 'bottom' ? 'right' : value === 'right' ? 'left' : 'bottom') }} title="Move control dock to next edge" aria-label="Move control dock to next edge">⇄</button>
          <button type="button" className="gamewave-icon-control" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} aria-label={expanded ? 'Collapse GameWave controls' : 'Expand GameWave controls'}>{expanded ? '−' : '＋'}</button>
        </div>
      </div>
      {expanded && <>
        <div className="gamewave-game-library">
          <button type="button" className="gamewave-control gamewave-library-link" onClick={props.onOpenGameWave}>
            <span><TikoraIcon3D name="gaming" size={25} /></span><strong>Open GameWave</strong>
          </button>
          <small>The classic arcade and puzzle collection is hosted in the GameWave Game Library.</small>
        </div>
        <div className="gamewave-control-grid">
          <button type="button" className={props.microphoneMuted ? 'gamewave-control is-off' : 'gamewave-control is-on'} onClick={props.onToggleMicrophone}><span><TikoraIcon3D name="microphone" size={24} /></span><strong>{props.microphoneMuted ? 'Mic off' : 'Mic on'}</strong></button>
          <button type="button" className={props.cameraOff ? 'gamewave-control is-off' : 'gamewave-control is-on'} onClick={props.onToggleCamera}><span><TikoraIcon3D name="camera" size={24} /></span><strong>{props.cameraOff ? 'Camera off' : 'Camera on'}</strong></button>
          <button type="button" className={props.shareActive ? 'gamewave-control is-on' : 'gamewave-control'} onClick={props.onToggleShare} disabled={props.shareBusy}><span><TikoraIcon3D name="share" size={24} /></span><strong>{props.shareBusy ? 'Connecting…' : props.shareActive ? 'Stop share' : 'Share screen'}</strong></button>
          <button type="button" className={props.chatVisible ? 'gamewave-control is-on' : 'gamewave-control is-off'} onClick={props.onToggleChat}><span><TikoraIcon3D name="chat" size={24} /></span><strong>{props.chatVisible ? 'Hide chat' : 'Show chat'}</strong></button>
          <button type="button" className="gamewave-control" onClick={props.onOpenGuestLayout}><span><TikoraIcon3D name="more" size={24} /></span><strong>Stage layout</strong></button>
          <button type="button" className="gamewave-control" onClick={props.onOpenGuests}><span><TikoraIcon3D name="friends" size={24} /></span><strong>Manage guests</strong></button>
        </div>
        <div className="gamewave-dock-section">
          <div className="gamewave-section-heading"><strong>Preferred layout preset</strong><small>Saved on this device</small></div>
          <div className="gamewave-layout-options" role="group" aria-label="GameWave layout preset">
            {layoutOptions.map((option) => <button type="button" key={option} className={layout === option ? 'selected' : ''} onClick={() => props.onLayoutPresetChange(option)} aria-pressed={layout === option}>{option}</button>)}
          </div>
          <p className="gamewave-layout-note">This preference is saved on this device and changes your local gameplay stage. Use Stage layout to edit the room's supported guest arrangement.</p>
        </div>
        <div className="gamewave-controller">
          <div><strong>Device controller</strong><small>{controllerLabel}</small></div>
          <button type="button" className={controllerMonitoring ? 'gamewave-switch on' : 'gamewave-switch'} role="switch" aria-checked={controllerMonitoring} onClick={() => setControllerMonitoring((value) => !value)}><span /></button>
        </div>
        {controllerMonitoring && gamepads.length > 0 && <div className="gamewave-controller-list">{gamepads.map((pad) => <div key={pad.index}><span className="gamewave-controller-dot" /><span><strong>{pad.id}</strong><small>Controller {pad.index + 1} · {pad.buttons} buttons · {pad.axes} axes</small></span></div>)}</div>}
        {controllerError && <p className="gamewave-layout-note" role="status">{controllerError}</p>}
        <p className="gamewave-permission-note">Camera, microphone and screen capture use device permissions. Controller detection reports connected gamepads; it does not take over controls in other apps or games.</p>
      </>}
    </section>
  )
}
