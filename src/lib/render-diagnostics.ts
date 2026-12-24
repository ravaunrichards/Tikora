import { supabase } from './supabase'

type RenderErrorBoundary = 'root' | 'screen'

type RenderErrorReport = {
  boundary: RenderErrorBoundary
  screen: string
  error: Error
  componentStack?: string | null
}

const renderEventSessionKey = 'tikora:render-diagnostics-session'
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('')
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20)
}

function getRenderDiagnosticSessionId(): string {
  try {
    const existing = sessionStorage.getItem(renderEventSessionKey) ?? ''
    if (uuidPattern.test(existing)) return existing
    const created = createUuid()
    sessionStorage.setItem(renderEventSessionKey, created)
    return created
  } catch {
    return createUuid()
  }
}

const clientSessionId = getRenderDiagnosticSessionId()

/**
 * Best-effort reporting for React render failures. This uses a dedicated,
 * tightly rate-limited Edge Function action so normal LIVE telemetry volume
 * cannot consume the render-error reporting allowance. It never blocks UI
 * recovery and never includes an access token or room credential.
 */
export function reportTikoraRenderError(report: RenderErrorReport): void {
  if (!supabase) return

  const eventKey = report.boundary === 'root' ? 'root_render_failed' : 'live_screen_render_failed'
  const details = {
    screen: String(report.screen || 'unknown').slice(0, 80),
    pathname: typeof window !== 'undefined' ? window.location.pathname.slice(0, 160) : '',
    errorName: String(report.error?.name || 'Error').slice(0, 80),
    message: String(report.error?.message || 'Unknown render error').slice(0, 500),
    stack: String(report.error?.stack || '').slice(0, 4000),
    componentStack: String(report.componentStack || '').slice(0, 4000),
    appVersion: String(import.meta.env.VITE_APP_VERSION || 'unknown').slice(0, 80),
  }

  try {
    void supabase.functions.invoke('system-diagnostics', {
      body: { action: 'render_error', eventKey, clientSessionId, details },
    }).then(({ error }) => {
      if (error && import.meta.env.DEV) {
        console.debug('[Tikora diagnostics] Render error was not recorded:', error.message)
      }
    }).catch((error) => {
      if (import.meta.env.DEV) console.debug('[Tikora diagnostics] Render error transport failed:', error)
    })
  } catch (error) {
    if (import.meta.env.DEV) console.debug('[Tikora diagnostics] Render error reporting was unavailable:', error)
  }
}
