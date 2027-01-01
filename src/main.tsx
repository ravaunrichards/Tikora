import React, { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import ReactDOM from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { StatusBar, Style } from '@capacitor/status-bar'
import App from './App'
import RootErrorRecovery from './RootErrorRecovery'
import { reportTikoraRenderError } from './lib/render-diagnostics'
import { initializeTikoraDeviceCompatibility } from './device-compatibility'
import './styles.css'
import './account-tools.css'
import './design-system.css'
import './ui-ux-primitives.css'
import './premium-experience.css'
import './device-compatibility.css'
import './responsive-shell.css'
import './full-page-layout-contract.css'
import './mobile-touch-contract.css'

initializeTikoraDeviceCompatibility()

if (Capacitor.isNativePlatform()) {
  void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => undefined)
  void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined)
  void StatusBar.setBackgroundColor({ color: '#090b18' }).catch(() => undefined)
}

type AppErrorState = { hasError: boolean }

class AppErrorBoundary extends Component<{ children: ReactNode }, AppErrorState> {
  state: AppErrorState = { hasError: false }

  static getDerivedStateFromError(): Partial<AppErrorState> {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const report = {
      occurredAt: new Date().toISOString(),
      screen: window.location.pathname,
      errorName: error.name || 'Error',
      message: String(error.message || 'Unknown render error').slice(0, 1000),
      stack: String(error.stack || '').slice(0, 6000),
      componentStack: String(info.componentStack || '').slice(0, 6000),
      appVersion: import.meta.env.VITE_APP_VERSION || 'unknown',
    }

    // Device-local diagnostics contain the underlying exception, not a
    // user-facing diagnostic code or full-screen error message.
    try {
      const key = 'tikora:render-diagnostics'
      const previous = JSON.parse(sessionStorage.getItem(key) || '[]')
      const entries = Array.isArray(previous) ? previous : []
      sessionStorage.setItem(key, JSON.stringify([...entries, report].slice(-5)))
    } catch {
      // Storage may be disabled or full; console diagnostics remain available.
    }

    console.error('[Tikora] Root render failure', report)
    reportTikoraRenderError({
      boundary: 'root',
      screen: /live|viewer/i.test(info.componentStack || '') ? 'LIVE viewer' : 'App root',
      error,
      componentStack: info.componentStack,
    })
  }

  retry = () => this.setState({ hasError: false })

  render() {
    if (this.state.hasError) {
      return <RootErrorRecovery onRetry={this.retry} />
    }
    return this.props.children
  }
}

function TikoraAppRoot() {
  const [accountRevision, setAccountRevision] = useState(0)
  useEffect(() => {
    const handleAccountChange = () => setAccountRevision((current) => current + 1)
    window.addEventListener('tikora:account-changed', handleAccountChange)
    return () => window.removeEventListener('tikora:account-changed', handleAccountChange)
  }, [])
  // Keep the root aware of account changes without keying/remounting App.
  // The app's Supabase auth subscription updates the active session in place.
  void accountRevision
  return <App />
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary><TikoraAppRoot /></AppErrorBoundary>
  </React.StrictMode>,
)
