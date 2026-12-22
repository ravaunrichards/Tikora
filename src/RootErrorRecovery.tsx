type RootErrorRecoveryProps = {
  onRetry: () => void
}

/**
 * Do not replace the app or LIVE experience with a generic full-screen error.
 * The underlying exception remains available in the device console and the
 * local diagnostic trail, without displaying a diagnostic code to viewers.
 */
export default function RootErrorRecovery(_props: RootErrorRecoveryProps): null {
  return null
}
