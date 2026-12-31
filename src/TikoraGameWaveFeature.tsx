import { useEffect, useRef, useState } from 'react';
import { createTikoraProfileRevision } from './lib/profile-revision';
import { isNativeGameWaveCaptureAvailable, startNativeGameWaveCapture, stopNativeGameWaveCapture } from './lib/gamewave-native';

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

type NativeCaptureRequest = {
  type: 'GAMEWAVE_NATIVE_CAPTURE_REQUEST_V1';
  version: 1;
  requestId: string;
  action: 'start' | 'stop';
  roomId: string;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
  const [gameplayActive, setGameplayActive] = useState(false);
  const [profileSynced, setProfileSynced] = useState(false);
  const [profileSyncTimedOut, setProfileSyncTimedOut] = useState(false);
  const [nativeCaptureActive, setNativeCaptureActive] = useState(false);
  const [nativeCaptureBusy, setNativeCaptureBusy] = useState(false);
  const nativeCaptureActiveRef = useRef(false);
  const nativeCaptureBusyRef = useRef(false);
  const profileRevision = createTikoraProfileRevision([
    userId,
    displayName.trim().slice(0, 80),
    username.trim().replace(/^@/, '').slice(0, 40),
    avatarUrl,
    coverUrl,
  ]);

  useEffect(() => {
    let active = true;
    const respondToCaptureRequest = (requestId: string, ok: boolean, isActive: boolean, error?: string) => {
      frameRef.current?.contentWindow?.postMessage({
        type: 'TIKORA_GAMEWAVE_NATIVE_CAPTURE_RESULT_V1',
        version: 1,
        requestId,
        ok,
        active: isActive,
        error,
      }, GAMEWAVE_ORIGIN);
    };
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== GAMEWAVE_ORIGIN || event.source !== frameRef.current?.contentWindow) return;
      const message = event.data as Record<string, unknown> | null;
      if (!message || typeof message !== 'object') return;

      // The child sends this after installing its message listener. Re-send the
      // current TIKORA identity and access token on every iframe document load,
      // including reloads where React's existing loaded=true state cannot change.
      if (message.type === 'GAMEWAVE_READY_V1' && message.version === 1) {
        setProfileSyncAttempt((attempt) => attempt + 1);
        return;
      }

      if (message.type === 'GAMEWAVE_GAMEPLAY_STATE_V1' && message.version === 1 && typeof message.active === 'boolean') {
        setGameplayActive(message.active);
        return;
      }

      if (message.type === 'GAMEWAVE_PROFILE_SYNC_ACK_V1' && message.version === 1) {
        const profileAck = message as Partial<ProfileSyncAck>;
        if ((profileAck.userId ?? null) === userId && profileAck.profileRevision === profileRevision) {
          setProfileSynced(Boolean(userId));
          setProfileSyncTimedOut(false);
        }
        return;
      }

      if (message.type !== 'GAMEWAVE_NATIVE_CAPTURE_REQUEST_V1' || message.version !== 1) return;
      const captureRequest = message as Partial<NativeCaptureRequest>;
      const requestId = captureRequest.requestId;
      const roomId = captureRequest.roomId;
      if (typeof requestId !== 'string' || !UUID_PATTERN.test(requestId) ||
          typeof roomId !== 'string' || !UUID_PATTERN.test(roomId) ||
          (captureRequest.action !== 'start' && captureRequest.action !== 'stop')) return;
      if (nativeCaptureBusyRef.current) {
        respondToCaptureRequest(requestId, false, nativeCaptureActive, 'A native capture operation is already in progress.');
        return;
      }
      nativeCaptureBusyRef.current = true;
      setNativeCaptureBusy(true);
      try {
        if (captureRequest.action === 'start') {
          if (!userId || !accessToken) throw new Error('Sign in to TIKORA before starting native gameplay capture.');
          if (!isNativeGameWaveCaptureAvailable()) throw new Error('Native GameWave screen capture requires the TIKORA Android app on Android 10 or later.');
          await startNativeGameWaveCapture({
            roomName: 'gamewave-' + roomId,
            gameWaveRoomId: roomId,
            supabaseUrl,
            supabaseAnonKey: publishableKey,
            accessToken,
          }, () => {
            if (!active) return;
            nativeCaptureActiveRef.current = false;
            setNativeCaptureActive(false);
            frameRef.current?.contentWindow?.postMessage({
              type: 'TIKORA_GAMEWAVE_NATIVE_CAPTURE_STOPPED_V1',
              version: 1,
              reason: 'Android stopped gameplay screen capture.',
            }, GAMEWAVE_ORIGIN);
          });
          if (!active) return;
          nativeCaptureActiveRef.current = true;
          setNativeCaptureActive(true);
          respondToCaptureRequest(requestId, true, true);
        } else {
          await stopNativeGameWaveCapture();
          if (!active) return;
          nativeCaptureActiveRef.current = false;
          setNativeCaptureActive(false);
          respondToCaptureRequest(requestId, true, false);
        }
      } catch (error) {
        if (!active) return;
        respondToCaptureRequest(
          requestId,
          false,
          nativeCaptureActiveRef.current,
          error instanceof Error ? error.message : 'Native GameWave screen capture could not be started.',
        );
      } finally {
        nativeCaptureBusyRef.current = false;
        if (active) setNativeCaptureBusy(false);
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      active = false;
      window.removeEventListener('message', onMessage);
    };
  }, [userId, accessToken, supabaseUrl, publishableKey, profileRevision]);

  useEffect(() => () => {
    if (isNativeGameWaveCaptureAvailable()) void stopNativeGameWaveCapture();
  }, []);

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
    setGameplayActive(false);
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
    <section className={"tikora-gamewave-feature" + (gameplayActive ? " gameplay-active" : "")} aria-label="GameWave gaming workspace">\n      <style>{`.tikora-gamewave-feature.gameplay-active{position:fixed!important;inset:0!important;z-index:99999!important;width:100vw!important;height:100dvh!important;min-height:0!important;margin:0!important;padding:0!important;overflow:hidden!important;background:#080b13!important;display:flex!important;flex-direction:column!important}.tikora-gamewave-feature.gameplay-active>.tikora-gamewave-header{display:none!important}.tikora-gamewave-feature.gameplay-active>iframe{display:block!important;visibility:visible!important;position:absolute!important;inset:0!important;width:100vw!important;height:100dvh!important;min-height:100dvh!important;border:0!important;margin:0!important;padding:0!important}.tikora-gamewave-feature.gameplay-active>.tikora-gamewave-loading{display:none!important}`}</style>
      <header className="tikora-gamewave-header">
        <div className="tikora-gamewave-heading-copy">
          <strong>GAMEWAVE</strong>
          <span>Games, multiplayer and broadcast studio</span>
          <span role="status" aria-live="polite">{loaded ? profileStatus : 'Connecting to GameWave…'}</span>
          {nativeCaptureBusy && <span role="status">Applying Android capture request…</span>}
          {nativeCaptureActive && <span role="status">Android gameplay capture is active</span>}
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
