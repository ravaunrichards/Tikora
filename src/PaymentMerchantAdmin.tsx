import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { TikoraIcon3D } from './TikoraIcon3D'
import type { SupabaseClient } from '@supabase/supabase-js'

type Merchant = 'paypal' | 'wipay'
type Settings = { primary_merchant: Merchant; backup_merchant: Merchant | 'none'; checkout_behavior: 'customer' | 'default_with_alternatives' }
type Provider = { provider_id: Merchant; enabled: boolean; activation_status: string; credentials_configured: boolean; last_test_status: string; last_test_at: string | null; verified_at: string | null }
type DirectoryMerchant = { id: string; name: string; category: string; region: string; note: string }

const labels: Record<Merchant, string> = { paypal: 'PayPal', wipay: 'WiPay Jamaica' }

// Directory entries are discovery/catalog records only. They do not create provider
// integrations, credentials, activation records, or checkout methods.
const merchantDirectory: DirectoryMerchant[] = [
  { id: 'paypal', name: 'PayPal', category: 'Wallets & global checkout', region: 'Global; country eligibility applies', note: 'Existing Tikora integration; live verification required.' },
  { id: 'wipay', name: 'WiPay Jamaica', category: 'Caribbean payment gateways', region: 'Jamaica & Caribbean markets', note: 'Existing provider record; integration and verification remain pending.' },
  { id: 'powertranz', name: 'Powertranz (formerly First Atlantic Commerce)', category: 'Caribbean payment gateways', region: 'Caribbean markets', note: 'Potential regional gateway; merchant onboarding and API approval required.' },
  { id: 'fygaro', name: 'Fygaro', category: 'Caribbean payment gateways', region: 'Caribbean markets', note: 'Confirm Jamaica onboarding, settlement and digital-goods approval.' },
  { id: 'ezeepayments', name: 'EzeePayments', category: 'Caribbean payment gateways', region: 'Jamaica', note: 'Jamaica-focused option; confirm current merchant terms and integration access.' },
  { id: 'vendapay', name: 'VendaPay', category: 'Caribbean payment gateways', region: 'Jamaica / Caribbean', note: 'Confirm provider availability, settlement and API requirements.' },
  { id: 'amberpay', name: 'AmberPay', category: 'Caribbean payment gateways', region: 'Jamaica', note: 'Confirm acquiring bank, underwriting and technical integration.' },
  { id: 'lynk', name: 'Lynk', category: 'Caribbean payment gateways', region: 'Jamaica', note: 'Local wallet/payment option; confirm merchant checkout/API access.' },
  { id: 'scotiabank-ecom', name: 'Scotiabank eCom+', category: 'Caribbean bank gateways', region: 'Jamaica / Caribbean', note: 'Bank merchant-account eligibility and gateway integration required.' },
  { id: 'fiserv', name: 'Fiserv', category: 'Caribbean bank gateways', region: 'International; regional acquiring varies', note: 'Confirm local acquiring route and supported integration product.' },
  { id: 'cibc-1stpay', name: 'CIBC Caribbean 1stPay', category: 'Caribbean bank gateways', region: 'CIBC Caribbean markets', note: 'Requires eligible CIBC merchant relationship and gateway approval.' },
  { id: 'stripe', name: 'Stripe', category: 'Global payment platforms', region: 'Supported countries only', note: 'Jamaica-based business onboarding is not generally supported; verify entity eligibility.' },
  { id: 'square', name: 'Square', category: 'Global payment platforms', region: 'Supported countries only', note: 'Country-limited merchant onboarding; Jamaica availability must be confirmed.' },
  { id: 'adyen', name: 'Adyen', category: 'Global payment platforms', region: 'Selected countries / enterprise', note: 'Enterprise underwriting and supported-country approval required.' },
  { id: 'checkout-com', name: 'Checkout.com', category: 'Global payment platforms', region: 'Selected countries / enterprise', note: 'Confirm Jamaica merchant eligibility and product approval.' },
  { id: 'braintree', name: 'Braintree', category: 'Global payment platforms', region: 'Supported countries only', note: 'Confirm merchant-country eligibility and PayPal/Braintree product access.' },
  { id: 'authorize-net', name: 'Authorize.Net', category: 'Global payment platforms', region: 'Supported acquiring regions', note: 'Requires supported merchant account and acquiring bank.' },
  { id: '2checkout', name: '2Checkout (Verifone)', category: 'Merchant of record & global checkout', region: 'Country and product eligibility applies', note: 'Confirm digital-goods, stored-value and coin top-up policy.' },
  { id: 'worldpay', name: 'Worldpay', category: 'Global payment platforms', region: 'Supported acquiring regions', note: 'Confirm local acquiring, underwriting and API access.' },
  { id: 'nuvei', name: 'Nuvei', category: 'Global payment platforms', region: 'Selected countries / enterprise', note: 'Confirm Jamaica coverage and restricted-business approval.' },
  { id: 'rapyd', name: 'Rapyd', category: 'Global payment platforms', region: 'Country and product eligibility applies', note: 'Confirm Jamaica collection and settlement support.' },
  { id: 'flutterwave', name: 'Flutterwave', category: 'Regional payment platforms', region: 'Supported African and selected markets', note: 'Jamaica support is not assumed; verify country availability.' },
  { id: 'payoneer', name: 'Payoneer', category: 'Wallets & global checkout', region: 'Country and product eligibility applies', note: 'Primarily business payments; confirm checkout acceptance for this use case.' },
  { id: 'dodo', name: 'Dodo Payments', category: 'Merchant of record & global checkout', region: 'Country and product eligibility applies', note: 'Confirm Jamaica seller onboarding and virtual-coin/stored-value policy.' },
  { id: 'paddle', name: 'Paddle', category: 'Merchant of record & global checkout', region: 'Country and product eligibility applies', note: 'Product approval required; stored value and wallet top-ups may be restricted.' },
  { id: 'fastspring', name: 'FastSpring', category: 'Merchant of record & global checkout', region: 'Country and product eligibility applies', note: 'Confirm Jamaica onboarding and product-category approval.' },
  { id: 'gumroad', name: 'Gumroad', category: 'Merchant of record & global checkout', region: 'Country and product eligibility applies', note: 'Confirm payout eligibility and whether Tikora coin top-ups are permitted.' },
]

export default function PaymentMerchantAdmin() {
  const [settings, setSettings] = useState<Settings>({ primary_merchant: 'paypal', backup_merchant: 'wipay', checkout_behavior: 'customer' })
  const [providers, setProviders] = useState<Provider[]>([])
  const [directorySearch, setDirectorySearch] = useState('')
  const [directoryCategory, setDirectoryCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return }
    setLoading(true); setError('')
    // Payment tables were introduced after the checked-in generated Database type snapshot.
    // Use the standard unparameterized client here until types are regenerated from production schema.
    const paymentDb = supabase as unknown as SupabaseClient
    const [prefs, activation] = await Promise.all([
      paymentDb.from('payment_merchant_settings').select('primary_merchant, backup_merchant, checkout_behavior').eq('id', true).maybeSingle(),
      paymentDb.from('payment_provider_activation').select('provider_id, enabled, activation_status, credentials_configured, last_test_status, last_test_at, verified_at').order('provider_id'),
    ])
    if (prefs.error || activation.error) setError(prefs.error?.message || activation.error?.message || 'Could not load payment settings.')
    if (prefs.data) setSettings(prefs.data as Settings)
    if (activation.data) setProviders(activation.data as Provider[])
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  async function save() {
    if (!supabase) return
    const paymentDb = supabase as unknown as SupabaseClient
    setSaving(true); setError(''); setNotice('')
    const { error: saveError } = await paymentDb.from('payment_merchant_settings').update({
      primary_merchant: settings.primary_merchant,
      backup_merchant: settings.backup_merchant,
      checkout_behavior: settings.checkout_behavior,
      updated_at: new Date().toISOString(),
    }).eq('id', true)
    if (saveError) setError(saveError.message)
    else setNotice('Merchant preferences saved. Checkout routing remains gated by provider verification.')
    setSaving(false)
    await load()
  }

  const statusText = (provider: Provider) => {
    if (provider.activation_status === 'verified' && provider.enabled && provider.credentials_configured && provider.last_test_status === 'passed') return 'Verified and enabled'
    if (!provider.credentials_configured) return 'Credentials not verified'
    if (provider.last_test_status !== 'passed') return 'Payment test not passed'
    return provider.activation_status.replaceAll('_', ' ')
  }

  const categories = [...new Set(merchantDirectory.map(merchant => merchant.category))]
  const visibleMerchants = merchantDirectory.filter(merchant => {
    const query = directorySearch.trim().toLowerCase()
    const matchesQuery = !query || [merchant.name, merchant.region, merchant.category, merchant.note].some(value => value.toLowerCase().includes(query))
    return matchesQuery && (directoryCategory === 'all' || merchant.category === directoryCategory)
  })

  return <section className="admin-content payment-merchant-admin">
    <div className="admin-section-title"><div><h2><TikoraIcon3D name="payment-gateway" size={24} /> Payment merchants</h2><p>Choose merchant preferences and inspect provider activation evidence.</p></div></div>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    {loading ? <div className="admin-loading">Loading payment configuration…</div> : <>
      <div className="wallet-admin-panel">
        <h3>Default merchant preferences</h3>
        <p>Customers choose their payment method at checkout. These preferences do not force a merchant or activate a provider.</p>
        <div className="wallet-admin-form">
          <label>Primary merchant<select value={settings.primary_merchant} onChange={e => setSettings(s => ({ ...s, primary_merchant: e.target.value as Merchant }))}>{Object.entries(labels).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label>Backup merchant<select value={settings.backup_merchant} onChange={e => setSettings(s => ({ ...s, backup_merchant: e.target.value as Settings['backup_merchant'] }))}><option value="wipay">WiPay Jamaica</option><option value="paypal">PayPal</option><option value="none">No backup</option></select></label>
          <label>Checkout behaviour<select value={settings.checkout_behavior} onChange={e => setSettings(s => ({ ...s, checkout_behavior: e.target.value as Settings['checkout_behavior'] }))}><option value="customer">Customer chooses merchant</option><option value="default_with_alternatives">Default merchant with alternatives</option></select></label>
        </div>
        <div className="wallet-admin-actions"><button disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save merchant preferences'}</button><button className="secondary" disabled={saving} onClick={() => void load()}>Refresh status</button></div>
      </div>
      <div className="wallet-admin-panel">
        <h3>Merchant directory ({merchantDirectory.length})</h3>
        <p>Browse payment providers that may be candidates for Tikora. Directory entries are not connected payment methods. Country eligibility, Jamaican settlement, API access, fees, chargebacks and approval for digital coin top-ups must be confirmed with each provider before integration.</p>
        <div className="wallet-admin-form">
          <label>Search merchants<input type="search" value={directorySearch} onChange={e => setDirectorySearch(e.target.value)} placeholder="Search name, region or category" /></label>
          <label>Category<select value={directoryCategory} onChange={e => setDirectoryCategory(e.target.value)}><option value="all">All categories</option>{categories.map(category => <option key={category} value={category}>{category}</option>)}</select></label>
        </div>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Merchant</th><th>Category</th><th>Region / availability</th><th>Tikora status</th><th>Onboarding notes</th></tr></thead><tbody>
          {visibleMerchants.map(merchant => <tr key={merchant.id}><td><strong>{merchant.name}</strong></td><td>{merchant.category}</td><td>{merchant.region}</td><td><span className={'admin-status ' + (merchant.id === 'paypal' || merchant.id === 'wipay' ? 'open' : 'open')}>{merchant.id === 'paypal' || merchant.id === 'wipay' ? 'Existing record — verify' : 'Directory only — not integrated'}</span></td><td>{merchant.note}</td></tr>)}
          {visibleMerchants.length === 0 && <tr><td colSpan={5}>No merchants match this search.</td></tr>}
        </tbody></table></div>
      </div>
      <div className="wallet-admin-panel">
        <h3>Provider activation checks</h3>
        <p>A provider is not available for customer checkout until its credentials are confirmed server-side, a real provider health check succeeds, and a complete test payment passes.</p>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Merchant</th><th>Activation</th><th>Credentials</th><th>Last payment test</th><th>Verified</th></tr></thead><tbody>
          {providers.map(provider => <tr key={provider.provider_id}><td><strong>{labels[provider.provider_id]}</strong></td><td><span className={'admin-status ' + (provider.activation_status === 'verified' && provider.enabled && provider.last_test_status === 'passed' ? 'active' : 'open')}>{statusText(provider)}</span></td><td>{provider.credentials_configured ? 'Configured' : 'Not confirmed'}</td><td>{provider.last_test_status}{provider.last_test_at ? <small>{new Date(provider.last_test_at).toLocaleString()}</small> : null}</td><td>{provider.verified_at ? new Date(provider.verified_at).toLocaleString() : 'Not verified'}</td></tr>)}
        </tbody></table></div>
      </div>
      <div className="admin-note"><strong>Checkout separation and safety</strong><span>PayPal redirect checkout and PayPal direct card checkout remain separate methods. This settings screen does not change either flow. WiPay is shown as pending until its merchant credentials, server integration, webhook verification and end-to-end payment test are completed. Provider secrets must be stored in Supabase Edge Function secrets or Vault, never in browser storage or VITE_ variables. Adding a provider to the directory does not activate it or change the checkout integration.</span></div>
    </>}
  </section>
}
