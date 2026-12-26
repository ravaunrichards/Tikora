import { useEffect, useRef, useState } from 'react';
import { createTikoraProfileRevision } from './lib/profile-revision';

type Props = {
  onClose: () => void;
  userId: string | null;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  accessToken: string | null;
  supabaseUrl: string;
  publishableKey: string;
};

type ProfileSyncAck = {
  type: 'GAMEWAVE_PROFILE_SYNC_ACK_V1';
  version: 1;
  userId: string | null;
  profileRevision: string | null;
};

const DEFAULT_GAMEWAVE_URL = 'https://gamewave-web.onrender.com';

function resolveGameWaveOrigin(): string {
  const configured = import.meta.env.VITE_GAMEWAVE_URL?.trim() ?? '';
  try {
    const target = new URL(configured || DEFAULT_GAMEWAVE_URL);
    const isLocalDevelopment = target.hostname === 'localhost' || target.hostname === '127.0.0.1';
    if (target.protocol === 'https:' || (isLocalDevelopment && target.protocol === 'http:')) {
      return target.origin;
    }
  } catch {
    // Fall through to the verified production GameWave origin.
  }
  return new URL(DEFAULT_GAMEWAVE_URL).origin;
}

const GAMEWAVE_ORIGIN = resolveGameWaveOrigin();
const GAMEWAVE_LOAD_TIMEOUT_MS = 20_000;
const PROFILE_SYNC_TIMEOUT_MS = 8_000;

export default function TikoraGameWaveFeature({
  onClose, userId, displayName, username, avatarUrl, coverUrl,
  accessToken, supabaseUrl, publishableKey,
}: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [frameAttempt, setFrameAttempt] = useState(0);
  const [profileSyncAttempt, setProfileSyncAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [profileSynced, setProfileSynced] = useState(false);
  const [profileSyncTimedOut, setProfileSyncTimedOut] = useState(false);
  const profileRevision = createTikoraProfileRevision([
    userId,
    displayName.trim().slice(0, 80),
    username.trim().replace(/^@/, '').slice(0, 40),
    avatarUrl,
    coverUrl,
  ]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== GAMEWAVE_ORIGIN || event.source !== frameRef.current?.contentWindow) return;
      const message = event.data as Partial<ProfileSyncAck> | null;
      if (!message || message.type !== 'GAMEWAVE_PROFILE_SYNC_ACK_V1' || message.version !== 1) return;
      if ((message.userId ?? null) === userId && message.profileRevision === profileRevision) {
        setProfileSynced(Boolean(userId));
        setProfileSyncTimedOut(false);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [userId, profileRevision]);

  useEffect(() => {
    if (loaded || failed) return;
    const timeout = window.setTimeout(() => setFailed(true), GAMEWAVE_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, [loaded, failed, frameAttempt]);

  useEffect(() => {
    if (!loaded || !userId || profileSynced) return;
    const timeout = window.setTimeout(() => setProfileSyncTimedOut(true), PROFILE_SYNC_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, [loaded, userId, profileRevision, profileSynced, frameAttempt, profileSyncAttempt]);

  useEffect(() => {
    if (!loaded || !frameRef.current?.contentWindow) return;
    setProfileSynced(false);
    setProfileSyncTimedOut(false);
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
      auth: {
        accessToken,
        supabaseUrl,
        publishableKey,
      },
    }, GAMEWAVE_ORIGIN);
  }, [loaded, userId, displayName, username, avatarUrl, coverUrl, accessToken, supabaseUrl, publishableKey, profileRevision, profileSyncAttempt]);

  function retryGameWave() {
    setLoaded(false);
    setFailed(false);
    setProfileSynced(false);
    setProfileSyncTimedOut(false);
    setFrameAttempt((attempt) => attempt + 1);
  }

  const profileStatus = !userId
    ? 'Sign in to sync your TIKORA profile'
    : profileSynced
      ? 'TIKORA profile connected'
      : profileSyncTimedOut
        ? 'GameWave loaded · profile sync not confirmed'
        : 'Syncing TIKORA profile…';

  return (
    <section className="tikora-gamewave-feature" aria-label="GameWave gaming workspace">
      <header className="tikora-gamewave-header">
        <div className="tikora-gamewave-heading-copy">
          <strong>GAMEWAVE</strong>
          <span>Games, multiplayer and broadcast studio</span>
          <span role="status" aria-live="polite">{loaded ? profileStatus : 'Connecting to GameWave…'}</span>
        </div>
        <div className="tikora-gamewave-header-actions">
          {userId && loaded && profileSyncTimedOut && (
            <button
              type="button"
              onClick={() => setProfileSyncAttempt((attempt) => attempt + 1)}
            >
              Retry profile sync
            </button>
          )}
          <button type="button" onClick={onClose}>Back to Tikora</button>
        </div>
      </header>
      {failed ? (
        <div role="alert" className="tikora-gamewave-error">
          <strong>GameWave could not be loaded.</strong>
          <p>The GameWave service did not respond in time or could not be reached.</p>
          <button type="button" onClick={retryGameWave}>Retry GameWave</button>
        </div>
      ) : (
        <iframe
          key={frameAttempt}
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
      {!loaded && !failed && (
        <div className="tikora-gamewave-loading" role="status">
          Connecting securely to GameWave…
        </div>
      )}
    </section>
  );
}
