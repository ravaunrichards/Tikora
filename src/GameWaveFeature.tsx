import GameWaveApp from "./gamewave/App";
import { bindTikoraSupabaseClient } from "./gamewave/lib/supabase";
import { supabase } from "./lib/supabase";
import "./gamewave/styles.css";

/**
 * GameWave runs as an embedded TIKORA feature and binds to the existing
 * TIKORA Supabase singleton before its children mount. No second auth client
 * or separate GameWave migration ledger is created in integrated mode.
 */
export default function GameWaveFeature({ onExit }: { onExit?: () => void }) {
  if (!supabase) {
    return <section className="tikora-gamewave-root" role="status">
      <div className="gamewave-hostbar"><button type="button" onClick={onExit}>Back to TIKORA</button><strong>GAMEWAVE</strong></div>
    <div className="app-shell"><main className="main-content">
        <h2>GameWave is unavailable</h2>
        <p>TIKORA database configuration is not available in this build.</p>
      </main></div>
    </section>;
  }

  bindTikoraSupabaseClient(supabase);

  return <div className="tikora-gamewave-root" data-tikora-feature="gamewave">
    <div className="gamewave-hostbar"><button type="button" onClick={onExit}>Back to TIKORA</button><strong>TIKORA · GAMEWAVE</strong></div>
    <GameWaveApp embedded />
  </div>;
}
