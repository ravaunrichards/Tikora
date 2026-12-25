import { useEffect, useRef, useState } from 'react';
import { createTikoraProfileRevision } from './lib/profile-revision';

type Props = {
  onClose: () => void;
  userId: string | null;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  coverUrl: string | null;
};

type ProfileSyncAck = { type: 'GAMEWAVE_PROFILE_SYNC_ACK_V1'; version: 1; userId: string | null; profileRevision: string | null };

const GAMEWAVE_ORIGIN = 'https://gamewave-web.onrender.com';

export default function TikoraGameWaveFeature({
  onClose, userId, displayName, username, avatarUrl, coverUrl,
}: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [profileSynced, setProfileSynced] = useState(false);
  const profileRevision = createTikoraProfileRevision([userId, displayName.trim().slice(0, 80), username.trim().replace(/^@/, '').slice(0, 40), avatarUrl, coverUrl]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== GAMEWAVE_ORIGIN || event.source !== frameRef.current?.contentWindow) return;
      const message = event.data as Partial<ProfileSyncAck> | null;
      if (!message || message.type !== 'GAMEWAVE_PROFILE_SYNC_ACK_V1' || message.version !== 1) return;
      if ((message.userId ?? null) === userId && message.profileRevision === profileRevision) setProfileSynced(Boolean(userId));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [userId, profileRevision]);

  useEffect(() => {
    if (!loaded || !frameRef.current?.contentWindow) return;
    frameRef.current.contentWindow.postMessage({
      type: 'TIKORA_PROFILE_SYNC_V1',
      version: 1,
      profileRevision,
      profile: userId ? {
        userId,
        displayName: displayName.trim().slice(0, 80),
        username: username.trim().replace(/^@/, '').slice(0, 40),
        avatarUrl,
        coverUrl,
      } : null,
    }, GAMEWAVE_ORIGIN);
    setProfileSynced(false);
  }, [loaded, userId, displayName, username, avatarUrl, coverUrl, profileRevision]);

  return (
    <section className="tikora-gamewave-feature" aria-label="GameWave gaming workspace">
      <header className="tikora-gamewave-header">
        <div>
          <strong>GAMEWAVE</strong>
          <span>Games, multiplayer and broadcast studio</span>
          <span role="status" aria-live="polite">{userId ? (profileSynced ? 'TIKORA profile connected' : 'Syncing TIKORA profile…') : 'Sign in to sync your TIKORA profile'}</span>
        </div>
        <button type="button" onClick={onClose}>Back to Tikora</button>
      </header>
      {failed ? (
        <div role="alert" style={{ padding: 24, color: '#fff' }}>
          <strong>GameWave could not be loaded.</strong>
          <p>Check the GameWave service and try again.</p>
          <button type="button" onClick={() => { setFailed(false); setLoaded(false); setProfileSynced(false); }}>Retry</button>
        </div>
      ) : (
        <iframe
          ref={frameRef}
          title="GameWave gaming workspace"
          src={GAMEWAVE_ORIGIN + '/?embedded=1'}
          allow="camera; microphone; fullscreen; display-capture; autoplay; gamepad"
          referrerPolicy="strict-origin"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={{ visibility: loaded ? 'visible' : 'hidden' }}
        />
      )}
      {!loaded && !failed && <div role="status" style={{ position: 'absolute', inset: '64px 0 0', display: 'grid', placeItems: 'center', color: '#cbd5e1', pointerEvents: 'none' }}>Loading GameWave…</div>}
    </section>
  );
}
