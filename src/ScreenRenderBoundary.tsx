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

  retry = () => this.setState({ hasError: false, diagnosticId: null })

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <section className={this.props.screen === 'LIVE room' ? 'screen-fallback screen-fallback-live' : 'screen-fallback'} role="alert" aria-live="assertive">
          <div className="screen-fallback-icon" aria-hidden="true">!</div>
          <p className="eyebrow">TIKORA DISPLAY RECOVERY</p>
          <h1>This page could not be displayed</h1>
          <p>{this.props.screen === 'LIVE room' ? 'Tikora isolated an error in the LIVE interface. Your broadcast connection may still be running. Retry the interface or safely end/leave the LIVE.' : 'Tikora caught a page error instead of leaving an empty screen. Retry this page, return Home, or reload the app.'}</p>
          {this.state.diagnosticId && <p className="screen-fallback-diagnostic">Diagnostic reference: <strong>{this.state.diagnosticId}</strong></p>}
          <div className="screen-render-fallback-actions">
            <button type="button" className="button button-primary" onClick={this.retry}>Try this page again</button>
            {this.props.onExit
              ? <button type="button" className="button button-soft" onClick={this.props.onExit}>{this.props.exitLabel ?? 'Close screen'}</button>
              : <button type="button" className="button button-soft" onClick={() => window.location.assign('/')}>Return to Home</button>}
            <button type="button" className="button button-soft" onClick={() => window.location.reload()}>Reload Tikora</button>
          </div>
        </section>
      )
    }
    return this.props.children
  }
}
