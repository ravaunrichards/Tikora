import { useEffect, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';

const ACADEMY_ORIGIN = 'https://tikora-academy.onrender.com';
const ACADEMY_URL = ACADEMY_ORIGIN + '/';
type Props = {
  session: Session | null;
  onAuthRequired: () => void;
};

export default function TikoraAcademyFeature({ session, onAuthRequired }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const currentSession = useRef<Session | null>(session);
  currentSession.current = session;

  function sendSession() {
    const active = currentSession.current;
    const target = frame.current?.contentWindow;
    if (!target) return;
    if (!active?.access_token || !active.expires_at || active.expires_at * 1000 <= Date.now()) {
      target.postMessage({ type: 'TIKORA_ACADEMY_LOGOUT' }, ACADEMY_ORIGIN);
      return;
    }
    target.postMessage({
      type: 'TIKORA_ACADEMY_SESSION',
      protocolVersion: 1,
      accessToken: active.access_token,
      expiresAt: active.expires_at * 1000,
      supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
      supabaseAnonKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '',
      user: { id: active.user.id, email: active.user.email || '', name: String(active.user.user_metadata?.display_name || active.user.user_metadata?.full_name || active.user.email || 'Tikora learner') },
    }, ACADEMY_ORIGIN);
  }

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== ACADEMY_ORIGIN || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'TIKORA_ACADEMY_READY' && event.data?.protocolVersion === 1) {
        ready.current = true;
        sendSession();
      }
    }
    window.addEventListener('message', receive);
    return () => {
      window.removeEventListener('message', receive);
      ready.current = false;
    };
  }, []);

  useEffect(() => {
    if (ready.current) sendSession();
  }, [session]);

  return (
    <section className="tikora-academy-feature" style={{ display: 'flex', flexDirection: 'column', minHeight: 'calc(100dvh - 150px)', width: '100%', gap: 12 }}>
      {!session && (
        <div role="status" style={{ padding: 16, borderRadius: 12, background: 'var(--surface-secondary, #f3f4f6)' }}>
          <strong>Sign in to Tikora to use Tikora Academy.</strong>
          <p>Your Tikora account is used for Academy access. Course permissions and progress remain Academy-specific.</p>
          <button type="button" onClick={onAuthRequired}>Sign in</button>
        </div>
      )}
      <iframe
        ref={frame}
        title="Tikora Academy"
        src={ACADEMY_URL}
        onLoad={() => { ready.current = false; }}
        allow="camera; microphone; fullscreen; display-capture"
        referrerPolicy="strict-origin"
        style={{ border: 0, borderRadius: 12, width: '100%', flex: 1, minHeight: 680, background: 'transparent' }}
      />
    </section>
  );
}
