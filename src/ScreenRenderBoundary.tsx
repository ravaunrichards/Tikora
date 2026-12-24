import { reportTikoraRenderError } from './lib/render-diagnostics'
import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { screen: string; children: ReactNode; onExit?: () => void; exitLabel?: string; fallback?: ReactNode }
type State = { hasError: boolean }

export default class ScreenRenderBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const report = {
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
    reportTikoraRenderError({
      boundary: 'screen',
      screen: this.props.screen,
      error,
      componentStack: info.componentStack,
    })
  }

  render() {
    if (this.state.hasError) {
      const isLive = this.props.screen.toLowerCase().includes('live')

      // Never cover LIVE with a generic render-error screen.
      if (isLive) return this.props.fallback ?? (
        <section className="screen-fallback live-screen-fallback" role="alert" aria-label="LIVE display recovery">
          <div className="screen-fallback-icon" aria-hidden="true">!</div>
          <strong>LIVE display stopped rendering.</strong>
          <p>
            The broadcast room may still be connected. Tikora saved a local render diagnostic.
            Retry the display first; end or leave the LIVE only if recovery fails.
          </p>
          <div className="screen-render-fallback-actions">
            <button type="button" className="button button-primary" onClick={() => this.setState({ hasError: false })}>Retry LIVE display</button>
            {this.props.onExit && <button type="button" className="button button-soft" onClick={this.props.onExit}>{this.props.exitLabel ?? 'Leave LIVE'}</button>}
          </div>
        </section>
      )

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
