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

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() { return { hasError: true } }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Tikora screen failed to render:', error, info.componentStack)
  }
  render() {
    if (this.state.hasError) return (
      <main className="app-error-screen" role="alert" aria-live="assertive">
        <section className="app-error-card">
          <div className="app-error-mark" aria-hidden="true">!</div>
          <p className="eyebrow">TIKORA RECOVERY</p>
          <h1>This screen couldn't be displayed.</h1>
          <p>Something went wrong while loading this part of Tikora. Your screen is not intentionally left blank. Try again, or reload Tikora.</p>
          <button type="button" className="button button-primary" onClick={() => window.location.reload()}>Reload Tikora</button>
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
