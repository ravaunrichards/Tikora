import type { ReactElement } from 'react'

type RootErrorRecoveryProps = {
  diagnosticId: string | null
  onRetry: () => void
}

/** Minimal root-error controls without visible recovery or diagnostic messaging. */
export default function RootErrorRecovery({ onRetry }: RootErrorRecoveryProps): ReactElement {
  return (
    <main className="app-render-fallback" role="alert" aria-live="assertive">
      <section className="app-render-fallback-card">
        <h1>TIKORA</h1>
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
