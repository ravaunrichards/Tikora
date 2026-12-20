import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { screen: string; children: ReactNode }
type State = { hasError: boolean }

export default class ScreenRenderBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Tikora] Page render failed:', this.props.screen, error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="screen-fallback" role="alert" aria-live="assertive">
          <div className="screen-fallback-icon" aria-hidden="true">!</div>
          <p className="eyebrow">TIKORA DISPLAY RECOVERY</p>
          <h1>This page could not be displayed</h1>
          <p>Tikora caught a page error instead of leaving an empty screen. Return to Home or reload the app and try again.</p>
          <div className="screen-render-fallback-actions">
            <button type="button" className="button button-primary" onClick={() => window.location.assign('/')}>Return to Home</button>
            <button type="button" className="button button-soft" onClick={() => window.location.reload()}>Reload Tikora</button>
          </div>
        </section>
      )
    }
    return this.props.children
  }
}
