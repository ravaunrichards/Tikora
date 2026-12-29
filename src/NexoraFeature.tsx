import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import './nexora-feature.css';

const NEXORA_ORIGIN = 'https://nexora-os-mu.vercel.app';

type NexoraProfile = {
  displayName: string;
  username: string;
  avatarUrl: string;
};

type Props = {
  session: Session;
  profile: NexoraProfile;
  onClose: () => void;
  onSignOut: () => void;
};

export default function NexoraFeature({ session, profile, onClose, onSignOut }: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);

  const sendSession = useCallback(() => {
    const target = frameRef.current?.contentWindow;
    if (!target) return;
    target.postMessage({
      type: 'TIKORA_SESSION',
      payload: {
        userId: session.user.id,
        displayName: profile.displayName || String(session.user.user_metadata?.display_name ?? session.user.user_metadata?.full_name ?? 'TIKORA user'),
        username: profile.username || String(session.user.user_metadata?.username ?? ''),
        avatarUrl: profile.avatarUrl || String(session.user.user_metadata?.avatar_url ?? session.user.user_metadata?.picture ?? ''),
      },
    }, NEXORA_ORIGIN);
  }, [session, profile]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== NEXORA_ORIGIN || event.source !== frameRef.current?.contentWindow) return;
      const message = event.data as { type?: string };
      if (message?.type === 'NEXORA_READY') {
        setReady(true);
        sendSession();
      } else if (message?.type === 'NEXORA_SIGNOUT_REQUEST') {
        onSignOut();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onSignOut, sendSession]);

  useEffect(() => {
    if (ready) sendSession();
  }, [ready, sendSession]);

  return (
    <main className="nexora-feature">
      <header className="nexora-feature-header">
        <div><span className="nexora-feature-mark">N</span><div><b>NEXORA OS</b><small>Connected to your TIKORA account</small></div></div>
        <button type="button" onClick={onClose} aria-label="Return to TIKORA Home">Return to TIKORA</button>
      </header>
      <iframe
        ref={frameRef}
        title="NEXORA OS"
        src={`${NEXORA_ORIGIN}/?embedded=1`}
        onLoad={() => { setReady(true); sendSession(); }}
        allow="clipboard-read; clipboard-write"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </main>
  );
}
