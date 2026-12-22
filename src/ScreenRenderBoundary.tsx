import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { screen: string; children: ReactNode; onExit?: () => void; exitLabel?: string; fallback?: ReactNode }
type State = { hasError: boolean; diagnosticId: string | null }

export default class ScreenRenderBoundary extends Component<Props, State> {
  state: State = { hasError: false, diagnosticId: null }

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const diagnosticId = `TK-${Date.now().toString(36).toUpperCase()}`
    this.setState({ diagnosticId })
    const report = {
      id: diagnosticId,
      occurredAt: new Date().toISOString(),
      screen: this.props.screen,
      errorName: error.name || 'Error',
      message: String(error.message || 'Unknown screen render error').slice(0, 1000),
      stack: String(error.stack || '').slice(0, 6000),
      componentStack: String(info.componentStack || '').slice(0, 6000),
    }

    try {
      const key = 'tikora:render-diagnostics'
      const previous = JSON.parse(sessionStorage.getItem(key) || '[]')
      const entries = Array.isArray(previous) ? previous : []
      sessionStorage.setItem(key, JSON.stringify([...entries, report].slice(-5)))
    } catch {
      // Storage may be disabled or full; console diagnostics remain available.
    }

    console.error('[Tikora] Page render failed:', report)
  }

  render() {
    if (this.state.hasError) {
      const isLive = this.props.screen.toLowerCase().includes('live')

      // LIVE must never be covered by a generic render-error screen. Keep an
      // explicitly supplied safe control fallback; otherwise remove the
      // overlay entirely. The underlying exception remains recorded above.
      if (isLive) return this.props.fallback ?? null

      if (this.props.fallback) return this.props.fallback
      return (
        <section className="screen-fallback" role="status" aria-label="Screen unavailable">
          {this.props.onExit
            ? <button type="button" className="button button-soft" onClick={this.props.onExit}>{this.props.exitLabel ?? 'Close screen'}</button>
            : <button type="button" className="button button-soft" onClick={() => window.location.assign('/')}>Return to Home</button>}
        </section>
      )
    }
    return this.props.children
  }
}
