type RootErrorRecoveryProps = {
  diagnosticId: string | null
  onRetry: () => void
}

/**
 * The root error boundary records diagnostics in main.tsx. Do not render a
 * full-screen recovery panel over the app or interrupt the LIVE entry flow.
 * A root render error remains visible in the device console and local
 * diagnostic trail; this component intentionally renders no UI.
 */
export default function RootErrorRecovery(_props: RootErrorRecoveryProps): null {
  return null
}
