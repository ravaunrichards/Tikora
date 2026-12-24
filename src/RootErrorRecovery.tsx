type RootErrorRecoveryProps = {
  onRetry: () => void
}

/**
 * Keep the application recoverable when an exception escapes a screen-level
 * boundary. In particular, never turn a failed LIVE transition into a silent
 * black/blank viewport; the broadcast may still be running on the server.
 */
export default function RootErrorRecovery({ onRetry }: RootErrorRecoveryProps) {
  return (
    <main className="app-render-fallback" role="alert" aria-live="assertive">
      <section className="app-render-fallback-card">
        <div className="eyebrow">TIKORA RECOVERY</div>
        <h1>Tikora encountered a display error.</h1>
        <p>
          The current screen could not finish rendering. If this happened during a LIVE broadcast,
          the room may still be active. Check its status before starting another broadcast.
        </p>
        <div className="app-render-fallback-actions">
          <button type="button" className="button button-primary" onClick={onRetry}>Try to restore Tikora</button>
          <button type="button" className="button button-outline" onClick={() => window.location.reload()}>Reload Tikora</button>
        </div>
      </section>
    </main>
  )
}
