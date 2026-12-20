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
    // Keep the root boundary to contain render crashes and retain diagnostics,
    // but do not replace the LIVE experience with the legacy recovery panel.
    if (this.state.hasError) return null
    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </React.StrictMode>,
)
