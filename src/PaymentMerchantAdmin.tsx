import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { TikoraIcon3D } from './TikoraIcon3D'
import type { SupabaseClient } from '@supabase/supabase-js'

type Merchant = string
type Settings = { primary_merchant: string; backup_merchant: string; custom_merchant_name?: string | null; checkout_behavior: 'customer' | 'default_with_alternatives' }
type Provider = { provider_id: string; enabled: boolean; activation_status: string; credentials_configured: boolean; last_test_status: string; last_test_at: string | null; verified_at: string | null }
type DirectoryMerchant = { id: string; name: string; category: string; region: string; note: string }

const labels: Record<string, string> = { paypal: 'PayPal', wipay: 'WiPay Jamaica' }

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
  { id: 'gumroad', name: 'Gumroad', category: 'Merchant of record & global checkout', region: 'Country and product eligibility applies', note: 'Confirm payout eligibility and whether Tikora coin top-ups are permitted.' },,
  { id: 'ncb', name: 'NCB Merchant Services / Powertranz', category: 'Jamaican acquiring & gateway', region: 'Jamaica', note: 'Merchant onboarding and Powertranz/API approval required.' },
  { id: 'jmmbecom', name: 'JMMB Bank e-Commerce', category: 'Jamaican bank acquiring', region: 'Jamaica', note: 'Merchant agreement and gateway/API access required.' },
  { id: 'firstglobal', name: 'First Global Bank / Powertranz', category: 'Jamaican acquiring & gateway', region: 'Jamaica', note: 'Bank merchant account and gateway onboarding required.' },
  { id: 'fac', name: 'First Atlantic Commerce (FAC)', category: 'Caribbean payment gateway', region: 'Caribbean & Central America', note: 'Often supplied through a local acquiring bank; confirm current Powertranz migration/product route.' },
  { id: 'lasco-biz', name: 'LASCO Biz', category: 'Jamaican payment collection', region: 'Jamaica', note: 'Confirm supported online checkout/API and product category.' },
  { id: 'inkress', name: 'Inkress', category: 'Jamaican payment platform', region: 'Jamaica', note: 'Listed options include WiPay, Lynk and bank transfer; check current provider support.' },
  { id: 'caribpay', name: 'CaribPay', category: 'Caribbean gateway integration', region: 'Jamaica / Caribbean', note: 'Third-party integration to Powertranz; merchant account required.' },
  { id: 'bluegate', name: 'BlueGate', category: 'Caribbean gateway integration', region: 'Jamaica', note: 'Third-party Powertranz integration; check supported platform and account.' },
  { id: 'amazon-pay', name: 'Amazon Pay', category: 'Global digital wallet', region: 'Selected countries', note: 'Seller-country and product eligibility apply.' },
  { id: 'apple-pay', name: 'Apple Pay', category: 'Digital wallet / tokenized cards', region: 'Supported issuer and processor markets', note: 'Requires a supported acquirer/PSP and device/region eligibility.' },
  { id: 'google-pay', name: 'Google Pay', category: 'Digital wallet / tokenized cards', region: 'Supported issuer and processor markets', note: 'Requires a supported acquirer/PSP and device/region eligibility.' },
  { id: 'verifone-2checkout', name: 'Verifone 2Checkout', category: 'Global checkout / merchant services', region: 'Country and product eligibility', note: 'Stored-value and virtual coin top-ups require explicit approval.' },
  { id: 'global-payments', name: 'Global Payments', category: 'Global acquiring', region: 'Regional availability varies', note: 'Confirm Jamaican acquiring and e-commerce gateway.' },
  { id: 'cybersource', name: 'Visa Cybersource', category: 'Global gateway and fraud tools', region: 'Supported markets', note: 'Requires acquiring bank and merchant approval.' },
  { id: 'airwallex', name: 'Airwallex', category: 'Global business payments', region: 'Supported countries', note: 'Confirm Jamaica merchant onboarding.' },
  { id: 'bluesnap', name: 'BlueSnap', category: 'Global payment platform', region: 'Country and product eligibility', note: 'Confirm seller-country and stored-value approval.' },
  { id: 'paysafe', name: 'Paysafe', category: 'Global payments', region: 'Country and product eligibility', note: 'Specific product and country coverage vary.' },
  { id: 'worldline', name: 'Worldline', category: 'Global payment services', region: 'Regional availability varies', note: 'Confirm local acquiring and gateway product.' },
  { id: 'elavon', name: 'Elavon', category: 'Acquiring and gateway', region: 'Selected markets', note: 'Confirm Jamaica merchant availability.' },
  { id: 'shift4', name: 'Shift4', category: 'Payment processing', region: 'Selected markets', note: 'Confirm merchant-country onboarding.' },
  { id: 'moneris', name: 'Moneris', category: 'Canadian payment processor', region: 'Primarily Canada', note: 'Not a default Jamaica option; requires eligible Canadian merchant.' },
  { id: 'helcim', name: 'Helcim', category: 'Merchant services', region: 'Supported countries', note: 'Confirm country availability.' },
  { id: 'stax', name: 'Stax', category: 'Merchant services', region: 'Supported countries', note: 'Confirm country availability.' },
  { id: 'finix', name: 'Finix', category: 'Payment infrastructure', region: 'Selected markets', note: 'Platform/marketplace underwriting required.' },
  { id: 'nmi', name: 'NMI', category: 'Gateway platform', region: 'Through supported acquirers', note: 'Requires merchant account and gateway setup.' },
  { id: '2c2p', name: '2C2P', category: 'APAC payment platform', region: 'Asia-Pacific focus', note: 'Country and merchant approval required.' },
  { id: 'paystack', name: 'Paystack', category: 'Regional payment platform', region: 'Selected African markets', note: 'Jamaica not assumed supported.' },
  { id: 'dlocal', name: 'dLocal', category: 'Emerging-market payments', region: 'Selected markets', note: 'Confirm Jamaica collection support.' },
  { id: 'ebanx', name: 'EBANX', category: 'Cross-border local payments', region: 'Selected markets', note: 'Confirm Jamaica coverage and product approval.' },
  { id: 'payu', name: 'PayU', category: 'Regional payment platform', region: 'Selected markets', note: 'Country-specific PayU entities; verify Jamaica.' },
  { id: 'mercado-pago', name: 'Mercado Pago', category: 'LATAM digital wallet and processor', region: 'Latin America', note: 'Not a Jamaica domestic acquiring default.' },
  { id: 'razorpay', name: 'Razorpay', category: 'India-focused payment platform', region: 'Selected markets', note: 'India merchant eligibility generally required.' },
  { id: 'cashfree', name: 'Cashfree Payments', category: 'India-focused payment platform', region: 'Selected markets', note: 'India merchant eligibility generally required.' },
  { id: 'xendit', name: 'Xendit', category: 'Southeast Asia payments', region: 'Selected markets', note: 'Regional seller-country eligibility applies.' },
  { id: '2c2p', name: '2C2P', category: 'APAC payment platform', region: 'Asia-Pacific focus', note: 'Country and merchant approval required.' },
  { id: 'payfast', name: 'Payfast by Network', category: 'South African payment platform', region: 'South Africa', note: 'South African merchant eligibility applies.' },
  { id: 'iyzico', name: 'iyzico', category: 'Turkey payment platform', region: 'Turkey and supported markets', note: 'Country eligibility applies.' },
  { id: 'paytrail', name: 'Paytrail', category: 'Nordic payment platform', region: 'Finland / Nordics', note: 'Country eligibility applies.' },
  { id: 'mollie', name: 'Mollie', category: 'European payment platform', region: 'Supported European countries', note: 'Jamaica onboarding not assumed.' },
  { id: 'klarna', name: 'Klarna', category: 'Buy now, pay later', region: 'Selected countries', note: 'Consumer finance, country and merchant approval required.' },
  { id: 'afterpay', name: 'Afterpay / Clearpay', category: 'Buy now, pay later', region: 'Selected countries', note: 'Country and product approval required.' },
  { id: 'affirm', name: 'Affirm', category: 'Buy now, pay later', region: 'Selected countries', note: 'Country and product approval required.' },
  { id: 'skrill', name: 'Skrill', category: 'Digital wallet', region: 'Country-specific availability', note: 'Confirm merchant acquiring and coin top-up acceptance.' },
  { id: 'neteller', name: 'Neteller', category: 'Digital wallet', region: 'Country-specific availability', note: 'Confirm merchant acquiring and coin top-up acceptance.' },
  { id: 'paysend', name: 'Paysend', category: 'Cross-border payments', region: 'Country-specific', note: 'Primarily remittance/card transfer; not necessarily checkout acquiring.' },
  { id: 'wise', name: 'Wise Business', category: 'Business account / transfers', region: 'Country-specific', note: 'Not a general-purpose card checkout gateway.' },
  { id: 'bank-transfer', name: 'Direct bank transfer', category: 'Bank transfer', region: 'Jamaican banks', note: 'Manual/automated reconciliation and proof-of-payment workflow required.' },
]

export default function PaymentMerchantAdmin() {
  const [settings, setSettings] = useState<Settings>({ primary_merchant: 'paypal', backup_merchant: 'wipay', custom_merchant_name: '', checkout_behavior: 'customer' })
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
      paymentDb.from('payment_merchant_settings').select('primary_merchant, backup_merchant, custom_merchant_name, checkout_behavior').eq('id', true).maybeSingle(),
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
      custom_merchant_name: settings.custom_merchant_name?.trim() || null,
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
  const merchantLabel = (id: string) => id === 'none' ? 'No secondary provider' : id === 'custom' ? (settings.custom_merchant_name?.trim() || 'Custom provider') : merchantDirectory.find(m => m.id === id)?.name || id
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
        <p>You control the primary and secondary preference. A customer-choice option and a custom provider entry are also available. Selecting a provider here does not integrate, activate or route payments until its adapter, credentials, compliance approval and end-to-end tests are complete.</p>
        <div className="wallet-admin-form">
          <label>Primary merchant<select value={settings.primary_merchant} onChange={e => setSettings(s => ({ ...s, primary_merchant: e.target.value }))}>{merchantDirectory.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}<option value="custom">Custom provider…</option></select></label>
          <label>Secondary merchant<select value={settings.backup_merchant} onChange={e => setSettings(s => ({ ...s, backup_merchant: e.target.value }))}><option value="none">No secondary provider</option>{merchantDirectory.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}<option value="custom">Custom provider…</option></select></label>
          {(settings.primary_merchant === 'custom' || settings.backup_merchant === 'custom') && <label>Custom provider name<input maxLength={120} value={settings.custom_merchant_name || ''} onChange={e => setSettings(s => ({ ...s, custom_merchant_name: e.target.value }))} placeholder="Enter the provider name" required /></label>}
          <label>Checkout behaviour<select value={settings.checkout_behavior} onChange={e => setSettings(s => ({ ...s, checkout_behavior: e.target.value as Settings['checkout_behavior'] }))}><option value="customer">Customer chooses merchant</option><option value="default_with_alternatives">Default merchant with alternatives</option></select></label>
        </div>
        <div className="wallet-admin-actions"><button disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save merchant preferences'}</button><button className="secondary" disabled={saving} onClick={() => void load()}>Refresh status</button></div>
      </div>
      <div className="wallet-admin-panel">
        <h3>Merchant directory ({merchantDirectory.length})</h3>
        <p>Browse payment providers that may be candidates for Tikora. This is a broad provider/acquirer directory, not a claim that every listed company is a gateway or currently accepts Jamaican merchants. Entries are discovery records, not connected payment methods. Country eligibility, Jamaican settlement, API access, fees, chargebacks and approval for digital coin top-ups must be confirmed with each provider before integration.</p>
        <div className="wallet-admin-form">
          <label>Search merchants<input type="search" value={directorySearch} onChange={e => setDirectorySearch(e.target.value)} placeholder="Search name, region or category" /></label>
          <label>Category<select value={directoryCategory} onChange={e => setDirectoryCategory(e.target.value)}><option value="all">All categories</option>{categories.map(category => <option key={category} value={category}>{category}</option>)}</select></label>
        </div>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Merchant</th><th>Category</th><th>Region / availability</th><th>Tikora status</th><th>Onboarding notes</th></tr></thead><tbody>
          {visibleMerchants.map(merchant => <tr key={merchant.id}><td><strong>{merchant.name}</strong></td><td>{merchant.category}</td><td>{merchant.region}</td><td><span className={'admin-status ' + (merchant.id === 'paypal' || merchant.id === 'wipay' ? 'open' : 'open')}>{providers.some(p => p.provider_id === merchant.id) ? 'Existing provider record — verify' : 'Directory only — not integrated'}</span></td><td>{merchant.note}</td></tr>)}
          {visibleMerchants.length === 0 && <tr><td colSpan={5}>No merchants match this search.</td></tr>}
        </tbody></table></div>
      </div>
      <div className="wallet-admin-panel">
        <h3>Provider activation checks</h3>
        <p>A provider is not available for customer checkout until its credentials are confirmed server-side, a real provider health check succeeds, and a complete test payment passes.</p>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Merchant</th><th>Activation</th><th>Credentials</th><th>Last payment test</th><th>Verified</th></tr></thead><tbody>
          {providers.map(provider => <tr key={provider.provider_id}><td><strong>{merchantLabel(provider.provider_id)}</strong></td><td><span className={'admin-status ' + (provider.activation_status === 'verified' && provider.enabled && provider.last_test_status === 'passed' ? 'active' : 'open')}>{statusText(provider)}</span></td><td>{provider.credentials_configured ? 'Configured' : 'Not confirmed'}</td><td>{provider.last_test_status}{provider.last_test_at ? <small>{new Date(provider.last_test_at).toLocaleString()}</small> : null}</td><td>{provider.verified_at ? new Date(provider.verified_at).toLocaleString() : 'Not verified'}</td></tr>)}
        </tbody></table></div>
      </div>
      <div className="admin-note"><strong>Checkout separation and safety</strong><span>PayPal redirect checkout and PayPal direct card checkout remain separate methods. This settings screen does not change either flow. Only PayPal and WiPay currently have provider activation records; every other directory entry remains unintegrated until its adapter, credentials, webhook/signature verification and end-to-end test are delivered. Provider secrets must be stored in Supabase Edge Function secrets or Vault, never in browser storage or VITE_ variables. Adding a provider to the directory does not activate it or change the checkout integration.</span></div>
    </>}
  </section>
}
