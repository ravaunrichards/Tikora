import { useCallback, useEffect, useRef } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './lead-broadcast-feature.css'

const LEAD_BROADCAST_ORIGIN = 'https://tikora-lead-broadcast.onrender.com'
const LEAD_BROADCAST_URL = LEAD_BROADCAST_ORIGIN + '/'

export default function LeadBroadcastFeature({
  session,
  onClose,
}: {
  session: Session
  onClose: () => void
}) {
  const frameRef = useRef<HTMLIFrameElement>(null)

  const sendSession = useCallback(() => {
    const target = frameRef.current?.contentWindow
    if (!target) return
    target.postMessage({
      type: 'TIKORA_LEAD_BROADCAST_AUTH',
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: session.expires_at,
        token_type: session.token_type,
        user: session.user,
      },
    }, LEAD_BROADCAST_ORIGIN)
  }, [session])

  useEffect(() => {
    sendSession()
  }, [sendSession])

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== LEAD_BROADCAST_ORIGIN || event.source !== frameRef.current?.contentWindow) return
      if (event.data?.type === 'TIKORA_LEAD_BROADCAST_READY') sendSession()
      if (event.data?.type === 'TIKORA_LEAD_BROADCAST_SIGN_OUT') {
        void supabase?.auth.signOut()
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [sendSession])

  return (
    <section className="lead-broadcast-feature" aria-label="TIKORA Lead Broadcast">
      <header className="lead-broadcast-feature-header">
        <div>
          <span className="eyebrow">TIKORA BUSINESS TOOLS</span>
          <h1>Lead Broadcast</h1>
          <p>Lead management, campaign planning, imports and compliance — connected to your TIKORA account.</p>
        </div>
        <button type="button" className="button button-outline" onClick={onClose}>Back to TIKORA</button>
      </header>
      <div className="lead-broadcast-embed">
        <iframe
          ref={frameRef}
          title="TIKORA Lead Broadcast workspace"
          src={LEAD_BROADCAST_URL}
          onLoad={sendSession}
          referrerPolicy="strict-origin"
          allow="clipboard-write"
        />
      </div>
    </section>
  )
}
