import { useEffect, useMemo, useState } from 'react';
import './payharbor-operations.css';

type Capability = {
  provider_id: string;
  capability: string;
  adapter_available: boolean;
  enabled: boolean;
  activation_status: string;
  last_test_status: string;
  verified_at: string | null;
};

type Provider = {
  provider_id: string;
  enabled: boolean;
  activation_status: string;
  credentials_configured: boolean;
  last_test_status: string;
  verified_at: string | null;
  adapter_available: boolean;
  directory_enabled: boolean;
};

type Props = { db: any };

const capabilityLabels: Record<string, string> = {
  payin: 'Cash-in / pay-in',
  payout: 'Cash-out / payout',
  p2p_transfer: 'Person-to-person transfer',
  bank_transfer: 'Bank transfer',
  mobile_money: 'Mobile money',
  refund: 'Refund',
  recurring: 'Recurring payment',
  merchant_settlement: 'Merchant settlement',
};

const plannedProducts = [
  ['Bank accounts', 'Approved deposit-taking institution and account programme required'],
  ['Virtual and physical cards', 'Authorized card issuer, card network and programme approval required'],
  ['Saved external cards', 'PCI-compliant token vault and processor approval required'],
  ['Bill payments', 'Biller aggregator contracts and settlement verification required'],
  ['Personal and business lending', 'Licensed lender, underwriting and credit servicing required'],
  ['Mortgages and auto loans', 'Licensed lending partner and jurisdictional product approval required'],
  ['Insurance', 'Authorized insurer or broker and product distribution approval required'],
  ['Investments and capital markets', 'Authorized securities dealer, custody and investment partner required'],
] as const;

function readiness(capability: Capability) {
  if (capability.enabled && capability.adapter_available && capability.activation_status === 'verified' &&
      capability.last_test_status === 'passed' && capability.verified_at) return 'Enabled and verified';
  if (!capability.adapter_available) return 'Adapter not implemented';
  if (capability.activation_status === 'suspended') return 'Suspended';
  if (capability.last_test_status === 'failed') return 'Last test failed';
  if (capability.last_test_status !== 'passed') return 'Verification test required';
  if (capability.activation_status !== 'verified' || !capability.verified_at) return 'Provider verification required';
  return 'Disabled by configuration';
}

export default function PayHarborOperations({ db }: Props) {
  const [capabilities, setCapabilities] = useState<Capability[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCapability, setSelectedCapability] = useState('all');
  const [lastUpdated, setLastUpdated] = useState('');

  async function load() {
    if (!db) {
      setError('The secure administration database connection is unavailable.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const [capabilityResult, merchantResult] = await Promise.all([
      db.from('payment_provider_capabilities')
        .select('provider_id,capability,adapter_available,enabled,activation_status,last_test_status,verified_at')
        .order('provider_id', { ascending: true }),
      db.rpc('admin_portal_list_merchants'),
    ]);
    if (capabilityResult.error) {
      setError('Capability records could not be loaded. Confirm administrator permissions and try again.');
    } else {
      setCapabilities((capabilityResult.data ?? []) as Capability[]);
    }
    if (merchantResult.error) {
      setError('Merchant verification records could not be loaded. Confirm owner permissions and try again.');
    } else {
      setProviders((merchantResult.data?.providers ?? []) as Provider[]);
    }
    setLastUpdated(new Date().toISOString());
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  const enabled = capabilities.filter((item) =>
    item.enabled && item.adapter_available && item.activation_status === 'verified' &&
    item.last_test_status === 'passed' && Boolean(item.verified_at),
  ).length;
  const adapters = capabilities.filter((item) => item.adapter_available).length;
  const verifiedProviders = providers.filter((item) =>
    item.enabled && item.adapter_available && item.activation_status === 'verified' &&
    item.credentials_configured && item.last_test_status === 'passed' && Boolean(item.verified_at),
  ).length;

  const filtered = useMemo(() => capabilities.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesQuery = !query || [item.provider_id, item.capability, item.activation_status, item.last_test_status]
      .some((value) => String(value ?? '').toLowerCase().includes(query));
    return matchesQuery && (selectedCapability === 'all' || item.capability === selectedCapability);
  }), [capabilities, search, selectedCapability]);

  return <div className="payharbor-operations">
    <section className="panel">
      <div className="section-head">
        <div><div className="eyebrow">PAYHARBOR · FINANCIAL OPERATIONS</div><h2>Provider and capability readiness</h2>
          <p className="hint">Operational view of existing provider records. This panel does not activate a gateway, issue cards, move money or approve regulated products.</p>
        </div>
        <button type="button" className="quiet" onClick={() => void load()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh status'}</button>
      </div>
      {error && <div className="payharbor-admin-alert" role="alert">{error}</div>}
      <div className="payharbor-admin-stats">
        <article><span>Verified capabilities</span><strong>{loading ? '—' : enabled}</strong><small>Enabled, tested and verified</small></article>
        <article><span>Available adapters</span><strong>{loading ? '—' : adapters}</strong><small>Provider capability adapters</small></article>
        <article><span>Verified providers</span><strong>{loading ? '—' : verifiedProviders}</strong><small>Provider activation records</small></article>
        <article><span>Capability records</span><strong>{loading ? '—' : capabilities.length}</strong><small>Distinct provider capabilities</small></article>
      </div>
      <p className="hint">Last refreshed: {lastUpdated ? new Date(lastUpdated).toLocaleString() : '—'}</p>
    </section>

    <section className="panel">
      <div className="section-head"><div><div className="eyebrow">CAPABILITY GATES</div><h2>Provider capability matrix</h2></div><span className="tag">Read-only</span></div>
      <div className="payharbor-admin-filters">
        <label>Search provider or status<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search provider, capability or status"/></label>
        <label>Capability<select value={selectedCapability} onChange={(event) => setSelectedCapability(event.target.value)}><option value="all">All capabilities</option>{Object.entries(capabilityLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      </div>
      {loading ? <p>Loading provider capabilities…</p> : filtered.length === 0 ? <p className="empty">No provider capability records match these filters.</p> : (
        <div className="table-wrap"><table><thead><tr><th>Provider</th><th>Capability</th><th>Adapter</th><th>Activation</th><th>Last test</th><th>Readiness</th></tr></thead><tbody>
          {filtered.map((item) => <tr key={item.provider_id + ':' + item.capability}>
            <td><b>{item.provider_id}</b></td>
            <td>{capabilityLabels[item.capability] ?? item.capability.replaceAll('_', ' ')}</td>
            <td>{item.adapter_available ? 'Available' : 'Not implemented'}</td>
            <td>{item.activation_status.replaceAll('_', ' ')}</td>
            <td>{item.last_test_status.replaceAll('_', ' ')}</td>
            <td><span className={readiness(item) === 'Enabled and verified' ? 'tag good' : 'tag warning'}>{readiness(item)}</span></td>
          </tr>)}
        </tbody></table></div>
      )}
      <p className="hint">A provider being listed in the merchant directory does not make it a connected integration. Capability activation requires the correct adapter, server-side credentials, legal eligibility, provider verification, passed end-to-end tests and recorded evidence.</p>
    </section>

    <section className="panel">
      <div className="section-head"><div><div className="eyebrow">BANKING PRODUCT ROADMAP</div><h2>Institution and issuer dependencies</h2></div><span className="tag warning">Not active</span></div>
      <div className="payharbor-product-grid">
        {plannedProducts.map(([name, requirement]) => <article key={name}><strong>{name}</strong><span>External authorization required</span><small>{requirement}</small></article>)}
      </div>
      <p className="hint">Do not create customer-facing balances, payment buttons or application approvals for these products until the relevant regulated institution or service provider is contracted, authorized and connected. All activation decisions must be auditable and role-restricted.</p>
    </section>
  </div>;
}
