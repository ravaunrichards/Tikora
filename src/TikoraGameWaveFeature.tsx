import { useState } from 'react';

type Props = { onClose: () => void };

const GAMEWAVE_ORIGIN = 'https://gamewave-web.onrender.com';

export default function TikoraGameWaveFeature({ onClose }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <section className="tikora-gamewave-feature" aria-label="GameWave gaming workspace">
      <header className="tikora-gamewave-header">
        <div><strong>GAMEWAVE</strong><span>Games, multiplayer and broadcast studio</span></div>
        <button type="button" onClick={onClose}>Back to Tikora</button>
      </header>
      {failed ? (
        <div role="alert" style={{ padding: 24, color: '#fff' }}>
          <strong>GameWave could not be loaded.</strong>
          <p>Check the GameWave service and try again.</p>
          <button type="button" onClick={() => { setFailed(false); setLoaded(false); }}>Retry</button>
        </div>
      ) : (
        <iframe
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
