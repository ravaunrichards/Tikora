import React, { Component, type ErrorInfo, type ReactNode } from 'react'
import ReactDOM from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import App from './App'
import './styles.css'
import './account-tools.css'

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
    if (this.state.hasError) return (
      <main className="app-error-screen" role="alert" aria-live="assertive">
        <section className="app-error-card">
          <div className="app-error-mark" aria-hidden="true">!</div>
          <p className="eyebrow">TIKORA RECOVERY</p>
          <h1>This screen couldn't be displayed.</h1>
          <p>Tikora caught an application error instead of leaving you with a black screen. Retry the app or reload it, then share the diagnostic reference with support if the problem continues.</p>
          {this.state.diagnosticId && <p className="app-error-diagnostic">Diagnostic reference: <strong>{this.state.diagnosticId}</strong></p>}
          <div className="app-error-actions">
            <button type="button" className="button button-primary" onClick={this.retry}>Try again</button>
            <button type="button" className="button button-soft" onClick={() => window.location.reload()}>Reload Tikora</button>
          </div>
        </section>
      </main>
    )
    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </React.StrictMode>,
)
