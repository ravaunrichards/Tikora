import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isTrustedNexoraMessage, NEXORA_ORIGIN } from './nexora-bridge';
import './nexora-feature.css';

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
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [bridgeError, setBridgeError] = useState('');
  const [frameVersion, setFrameVersion] = useState(0);
  const [immersive, setImmersive] = useState(false);

  const sendSession = useCallback(() => {
    const target = frameRef.current?.contentWindow;
    const expiresAt = session.expires_at ?? (Math.floor(Date.now() / 1000) + (session.expires_in ?? 3600));
    if (!target) return;
    if (!session.access_token || expiresAt <= Math.floor(Date.now() / 1000)) {
      setBridgeError('Your TIKORA session has expired. Sign in again to open NEXORA.');
      return;
    }
    setBridgeError('');
    target.postMessage({
      type: 'TIKORA_SESSION',
      payload: {
        userId: session.user.id,
        displayName: profile.displayName || String(session.user.user_metadata?.display_name ?? session.user.user_metadata?.full_name ?? 'TIKORA user'),
        username: profile.username || String(session.user.user_metadata?.username ?? ''),
        avatarUrl: profile.avatarUrl || String(session.user.user_metadata?.avatar_url ?? session.user.user_metadata?.picture ?? ''),
        accessToken: session.access_token,
        expiresAt,
      },
    }, NEXORA_ORIGIN);
  }, [session, profile]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedNexoraMessage(event.origin, event.source, frameRef.current?.contentWindow)) return;
      const message = event.data as { type?: string; userId?: string };
      if (message?.type === 'NEXORA_READY') {
        setFrameLoaded(true);
        sendSession();
      } else if (message?.type === 'NEXORA_SESSION_VERIFIED') {
        if (message.userId === session.user.id) {
          setReady(true);
          setBridgeError('');
        } else {
          setReady(false);
          setBridgeError('NEXORA returned a different account identity. Reconnect before continuing.');
        }
      } else if (message?.type === 'NEXORA_SESSION_REJECTED') {
        setReady(false);
        setBridgeError('NEXORA could not verify the current TIKORA session. Please retry or sign in again.');
      } else if (message?.type === 'NEXORA_FULLSCREEN_REQUEST' && typeof (event.data as { enabled?: unknown })?.enabled === 'boolean') {
        setImmersive(Boolean((event.data as { enabled: boolean }).enabled));
      } else if (message?.type === 'NEXORA_SIGNOUT_REQUEST') {
        onSignOut();
      } else if (message?.type === 'NEXORA_CLOSE_REQUEST') {
        setImmersive(false);
        onClose();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onClose, onSignOut, sendSession]);

  useEffect(() => {
    if (frameLoaded) sendSession();
  }, [frameLoaded, sendSession]);

  useEffect(() => {
    if (!frameLoaded || ready || bridgeError) return;
    const timeout = window.setTimeout(() => {
      setBridgeError('NEXORA loaded but did not complete its secure TIKORA session handshake.');
    }, 10000);
    return () => window.clearTimeout(timeout);
  }, [frameLoaded, ready, bridgeError, frameVersion]);

  function retryConnection() {
    setReady(false);
    setFrameLoaded(false);
    setBridgeError('');
    setFrameVersion((value) => value + 1);
  }

  const connectionLabel = bridgeError.toLowerCase().includes('expired')
    ? 'TIKORA session expired'
    : ready
      ? 'Secure TIKORA session connected'
      : bridgeError
        ? 'Connection needs attention'
        : frameLoaded
          ? 'Waiting for secure session…'
          : 'Loading NEXORA…';

  return (
    <main className={immersive ? "nexora-feature is-immersive" : "nexora-feature"}>
      <header className="nexora-feature-header">
        <div><span className="nexora-feature-mark">N</span><div><b>NEXORA OS</b><small role="status" aria-live="polite" aria-atomic="true">{connectionLabel}</small></div></div>
        <button type="button" onClick={onClose} aria-label="Return to TIKORA Home">Return to TIKORA</button>
      </header>
      <div className="nexora-frame-wrap">
        <iframe
          key={frameVersion}
          ref={frameRef}
          title="NEXORA OS"
          src={NEXORA_ORIGIN + '/?embedded=1'}
          onLoad={() => { setFrameLoaded(true); }}
          onError={() => setBridgeError('NEXORA could not be loaded. Check the connection and try again.')}
          allow="fullscreen; clipboard-read; clipboard-write"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
        {bridgeError && <div className="nexora-frame-error" role="alert">
          <b>NEXORA connection unavailable</b>
          <p>{bridgeError}</p>
          <button type="button" onClick={retryConnection}>Retry connection</button>
        </div>}
      </div>
    </main>
  );
}
