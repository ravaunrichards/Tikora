import React, { Component, type ErrorInfo, type ReactNode } from 'react'
import ReactDOM from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import App from './App'
import './styles.css'
import './account-tools.css'
import './design-system.css'
import './premium-experience.css'

if (Capacitor.isNativePlatform()) {
  void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined)
  void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined)
  void StatusBar.setBackgroundColor({ color: '#090b18' }).catch(() => undefined)
}

type AppErrorState = { hasError: boolean; diagnosticId: string | null }

class AppErrorBoundary extends Component<{ children: ReactNode }, AppErrorState> {
  state: AppErrorState = { hasError: false, diagnosticId: null }

  static getDerivedStateFromError(): Partial<AppErrorState> {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const diagnosticId = `TK-${Date.now().toString(36).toUpperCase()}`
    this.setState({ diagnosticId })
    const report = {
      id: diagnosticId,
      occurredAt: new Date().toISOString(),
      screen: window.location.pathname,
      errorName: error.name || 'Error',
      message: String(error.message || 'Unknown render error').slice(0, 1000),
      stack: String(error.stack || '').slice(0, 6000),
      componentStack: String(info.componentStack || '').slice(0, 6000),
      appVersion: import.meta.env.VITE_APP_VERSION || 'unknown',
    }

    // Device-local diagnostic trail only; never store tokens or user content.
    try {
      const key = 'tikora:render-diagnostics'
      const previous = JSON.parse(sessionStorage.getItem(key) || '[]')
      const entries = Array.isArray(previous) ? previous : []
      sessionStorage.setItem(key, JSON.stringify([...entries, report].slice(-5)))
    } catch {
      // Storage may be disabled or full; console diagnostics remain available.
    }

    console.error('[Tikora] Root render failure', report)
  }

  retry = () => this.setState({ hasError: false, diagnosticId: null })

  render() {
    if (this.state.hasError) {
      return (
        <main className="screen-fallback app-root-recovery" role="alert" aria-live="assertive">
          <div className="screen-fallback-icon" aria-hidden="true">!</div>
          <p className="eyebrow">TIKORA DISPLAY RECOVERY</p>
          <h1>Tikora could not display this screen</h1>
          <p>The app caught a rendering error instead of leaving a blank display. Your LIVE connection may still be active. Retry the screen or reload Tikora before starting another broadcast.</p>
          {this.state.diagnosticId && (
            <p className="screen-fallback-diagnostic">Diagnostic reference: <strong>{this.state.diagnosticId}</strong></p>
          )}
          <div className="screen-render-fallback-actions">
            <button type="button" className="button button-primary" onClick={this.retry}>Try again</button>
            <button type="button" className="button button-soft" onClick={() => window.location.assign('/')}>Return to Home</button>
            <button type="button" className="button button-soft" onClick={() => window.location.reload()}>Reload Tikora</button>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </React.StrictMode>,
)
