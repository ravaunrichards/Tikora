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
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          aria-live="assertive"
          style={{
            position: 'fixed', inset: 0, zIndex: 2147483647, display: 'grid',
            placeItems: 'center', overflowY: 'auto', padding: 24,
            color: '#f5f6ff', background: '#090b18', fontFamily: 'system-ui, sans-serif',
          }}
        >
          <section style={{
            width: 'min(100%, 520px)', padding: 28, borderRadius: 20,
            border: '1px solid rgba(190,203,255,.2)', background: '#141a2b',
            boxShadow: '0 24px 80px rgba(0,0,0,.4)',
          }}>
            <p style={{ color: '#ff7d9d', fontSize: 12, fontWeight: 800, letterSpacing: 2 }}>TIKORA RECOVERY</p>
            <h1 style={{ margin: '10px 0', color: '#fff', fontSize: 26 }}>This screen couldn't be displayed.</h1>
            <p style={{ color: '#c2cbe0', lineHeight: 1.6 }}>
              Tikora caught an application error instead of leaving you with a black screen.
              Try again or reload Tikora. If the problem continues, share the diagnostic reference with support.
            </p>
            {this.state.diagnosticId && (
              <p style={{ padding: 12, borderRadius: 10, background: '#0c1120', overflowWrap: 'anywhere' }}>
                Diagnostic reference: <strong>{this.state.diagnosticId}</strong>
              </p>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
              <button type="button" onClick={this.retry} style={{
                minHeight: 44, padding: '10px 18px', border: 0, borderRadius: 10,
                color: '#fff', background: '#7359e8', fontWeight: 800,
              }}>Try again</button>
              <button type="button" onClick={() => window.location.reload()} style={{
                minHeight: 44, padding: '10px 18px', border: '1px solid #46516d',
                borderRadius: 10, color: '#f5f6ff', background: 'transparent', fontWeight: 800,
              }}>Reload Tikora</button>
            </div>
          </section>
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
