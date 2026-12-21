import { useEffect, useRef, useState } from 'react'
import { supabase } from './lib/supabase'
import './meetwave.css'

const MEETWAVE_ORIGIN = 'https://meetwave-web.onrender.com'

export default function MeetWave({ onClose }: { onClose: () => void }) {
  const frameRef = useRef<HTMLIFrameElement | null>(null)
  const [bridgeStatus, setBridgeStatus] = useState('Connecting your Tikora account securely…')

  useEffect(() => {
    let active = true
    const handleMessage = async (event: MessageEvent) => {
      const frame = frameRef.current
      if (event.origin !== MEETWAVE_ORIGIN || event.source !== frame?.contentWindow) return
      if (event.data?.type !== 'MEETWAVE_AUTH_REQUEST' || typeof event.data?.requestId !== 'string') return

      const { data, error } = await supabase?.auth.getSession() ?? { data: { session: null }, error: null }
      if (!active || frameRef.current?.contentWindow !== event.source) return
      const token = error ? null : data.session?.access_token ?? null
      frameRef.current?.contentWindow?.postMessage({
        type: 'MEETWAVE_AUTH_RESPONSE',
        requestId: event.data.requestId,
        token,
      }, MEETWAVE_ORIGIN)
      setBridgeStatus(token ? 'Connected securely with your Tikora account.' : 'Sign in to Tikora to continue.')
    }

    window.addEventListener('message', handleMessage)
    return () => {
      active = false
      window.removeEventListener('message', handleMessage)
    }
  }, [])

  const frameUrl = `${MEETWAVE_ORIGIN}/?parentOrigin=${encodeURIComponent(window.location.origin)}`

  return (
    <section className="meetwave-shell meetwave-embedded-shell" aria-label="MeetWave meetings">
      <header className="meetwave-header meetwave-embedded-header">
        <div>
          <p className="meetwave-eyebrow">TIKORA COLLABORATION</p>
          <h1>MeetWave</h1>
          <p>Zoom-inspired meetings, connected to your Tikora identity.</p>
          <span className="meetwave-bridge-status" role="status">{bridgeStatus}</span>
        </div>
        <button className="meetwave-close" onClick={onClose}>Back to Tikora</button>
      </header>
      <iframe
        ref={frameRef}
        className="meetwave-embedded-frame"
        src={frameUrl}
        title="MeetWave video meetings"
        allow="camera; microphone; display-capture; autoplay; clipboard-write"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </section>
  )
}
