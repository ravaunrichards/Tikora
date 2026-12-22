import type { ReactElement } from 'react'

type RootErrorRecoveryProps = {
  diagnosticId: string | null
  onRetry: () => void
}

/**
 * Standalone, dependency-light recovery surface for an uncaught application
 * render error. Keep this component independent from App and feature providers.
 */
export default function RootErrorRecovery({ diagnosticId, onRetry }: RootErrorRecoveryProps): ReactElement {
  return (
    <main className="app-render-fallback" role="alert" aria-live="assertive">
      <section className="app-render-fallback-card">
        <p className="eyebrow">TIKORA RECOVERY</p>
        <h1>Tikora couldn't finish loading</h1>
        <p>A screen-level error interrupted the app. Your account session has not been cleared.</p>
        <p className="app-render-diagnostic">
          Diagnostic reference: <strong>{diagnosticId ?? 'Preparing…'}</strong>
        </p>
        <div className="app-render-fallback-actions">
          <button type="button" className="button button-primary" onClick={onRetry}>Try again</button>
          <button type="button" className="button button-follow" onClick={() => window.location.reload()}>
            Reload Tikora
          </button>
        </div>
      </section>
    </main>
  )
}
