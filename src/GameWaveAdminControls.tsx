import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, RefreshCw, Power, Wrench } from "lucide-react";
import { supabase } from "./lib/supabase";

type FeatureControl = {
  feature_key: string;
  is_enabled: boolean;
  maintenance_mode: boolean;
  updated_at: string;
};

export default function GameWaveAdminControls() {
  const [control, setControl] = useState<FeatureControl | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) {
      setError("TIKORA database connection is unavailable.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    const { data, error: requestError } = await supabase.rpc("admin_get_feature_controls");
    if (requestError) {
      setError(requestError.message);
      setControl(null);
    } else {
      const rows = Array.isArray(data) ? data as FeatureControl[] : [];
      setControl(rows.find(row => row.feature_key === "gamewave") ?? null);
      if (!rows.some(row => row.feature_key === "gamewave")) setError("GameWave control record is missing. Apply the TIKORA global migration before using these controls.");
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save(isEnabled: boolean, maintenanceMode: boolean) {
    if (!supabase || !control) return;
    setBusy(true);
    setError("");
    setNotice("");
    const { error: requestError } = await supabase.rpc("admin_set_feature_control", {
      p_feature_key: "gamewave",
      p_is_enabled: isEnabled,
      p_maintenance_mode: maintenanceMode
    });
    if (requestError) {
      setError(requestError.message);
    } else {
      setNotice("GameWave feature controls updated and recorded in the TIKORA admin audit log.");
      await load();
    }
    setBusy(false);
  }

  return <section className="admin-feature-controls">
    <div className="admin-section-title">
      <div><h3>GameWave feature controls</h3><p>Control permanent feature availability and maintenance mode across TIKORA. Changes require administrator authorization and are audit logged.</p></div>
      <button className="admin-row-action" onClick={() => void load()} disabled={loading || busy}><RefreshCw size={14}/> Refresh</button>
    </div>
    {loading && <div className="admin-empty">Loading GameWave controls…</div>}
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    {control && <div className="admin-report-list">
      <article className="admin-report">
        <div className="admin-report-top"><span className="admin-status">{control.is_enabled ? "Enabled" : "Disabled"}</span><time>Updated {new Date(control.updated_at).toLocaleString()}</time></div>
        <h3>Permanent TIKORA feature</h3>
        <p>GameWave remains in TIKORA navigation when enabled. Disabling it removes the entry and prevents automatic launch from Game Livestream. Existing LIVE sessions remain controlled by TIKORA.</p>
        <div className="admin-report-actions">
          <button disabled={busy || control.is_enabled} onClick={() => void save(true, control.maintenance_mode)}><Power size={14}/> Enable feature</button>
          <button disabled={busy || !control.is_enabled} onClick={() => void save(false, control.maintenance_mode)}>Disable feature</button>
        </div>
      </article>
      <article className="admin-report">
        <div className="admin-report-top"><span className="admin-status">{control.maintenance_mode ? "Maintenance mode" : "Normal operation"}</span></div>
        <h3>Maintenance mode</h3>
        <p>Temporarily prevents users from opening GameWave while leaving the feature registered and visible to administrators. It does not end or interrupt an active TIKORA LIVE session.</p>
        <div className="admin-report-actions">
          <button disabled={busy || control.maintenance_mode || !control.is_enabled} onClick={() => void save(control.is_enabled, true)}><Wrench size={14}/> Enable maintenance</button>
          <button disabled={busy || !control.maintenance_mode} onClick={() => void save(control.is_enabled, false)}>Resume normal operation</button>
        </div>
      </article>
      <div className="source-note"><ShieldCheck size={16}/><span>Feature settings are stored in TIKORA's shared Supabase database. The write path uses the existing administrator authorization function; direct browser writes to the control table are revoked.</span></div>
    </div>}
  </section>;
}
