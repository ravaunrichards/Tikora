import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'

type PackageRow = {
  id: string; label: string; coins: number; amount: number; currency_code: string;
  display_order: number; active: boolean
}
type Pricing = {
  currency_code: string; price_per_coin: number | null; min_custom_coins: number;
  max_custom_coins: number; custom_enabled: boolean
}
type FinancialCase = {
  id: string; provider: string; payment_environment: string; provider_case_id: string;
  case_type: string; status: string; amount: number | null; currency_code: string | null;
  coins_affected: number; reason: string | null; created_at: string
}
const emptyPricing: Pricing = { currency_code: 'USD', price_per_coin: null, min_custom_coins: 100, max_custom_coins: 100000, custom_enabled: false }
const emptyPackage = { label: '', coins: '1000', amount: '', currency_code: 'USD', display_order: '0', active: false }

export default function WalletPackagesAdmin() {
  const [rows,setRows] = useState<PackageRow[]>([])
  const [financialCases,setFinancialCases] = useState<FinancialCase[]>([])
  const [grantUserId,setGrantUserId] = useState('')
  const [grantCoins,setGrantCoins] = useState('100')
  const [grantNote,setGrantNote] = useState('')
  const [grantRequestId,setGrantRequestId] = useState<string | null>(null)
  const [pricing,setPricing] = useState<Pricing>(emptyPricing)
  const [draft,setDraft] = useState(emptyPackage)
  const [editingId,setEditingId] = useState<string | null>(null)
  const [loading,setLoading] = useState(true)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')

  const referencePackages = [
    { label: 'Starter', coins: 30, amount: 0.31, display_order: 1 },
    { label: 'Small', coins: 350, amount: 3.65, display_order: 2 },
    { label: 'Medium', coins: 700, amount: 7.25, display_order: 3 },
    { label: 'Large', coins: 1400, amount: 14.49, display_order: 4 },
    { label: 'Premium', coins: 3500, amount: 36.20, display_order: 5 },
    { label: 'Super', coins: 7000, amount: 72.39, display_order: 6 },
    { label: 'Ultimate', coins: 17500, amount: 180.99, display_order: 7 },
  ]

  const load = useCallback(async () => {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return }
    setLoading(true); setError('')
    const [packages,settings,cases] = await Promise.all([
      supabase.rpc('admin_list_wallet_topup_packages'),
      supabase.from('wallet_topup_settings').select('currency_code,price_per_coin,min_custom_coins,max_custom_coins,custom_enabled').eq('id',true).maybeSingle(),
      supabase.from('wallet_financial_cases' as any).select('id,provider,payment_environment,provider_case_id,case_type,status,amount,currency_code,coins_affected,reason,created_at').order('created_at', { ascending: false }).limit(100),
    ])
    if (packages.error) setError(packages.error.message)
    else setRows((packages.data ?? []) as PackageRow[])
    if (settings.data) setPricing({
      currency_code: settings.data.currency_code,
      price_per_coin: settings.data.price_per_coin == null ? null : Number(settings.data.price_per_coin),
      min_custom_coins: Number(settings.data.min_custom_coins),
      max_custom_coins: Number(settings.data.max_custom_coins),
      custom_enabled: Boolean(settings.data.custom_enabled),
    })
    if (settings.error) setError((current) => current || settings.error.message)
    if (cases.error) setError((current) => current || cases.error.message)
    else setFinancialCases((cases.data ?? []) as unknown as FinancialCase[])
    setLoading(false)
  },[])
  useEffect(() => { void load() },[load])

  async function grantPromotionalCoins(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    const requestId = grantRequestId ?? crypto.randomUUID()
    setGrantRequestId(requestId)
    setBusy(true); setError(''); setNotice('')
    const { data, error: grantError } = await (supabase as any).rpc('credit_tikora_promotional_coins', {
      p_user_id: grantUserId.trim(),
      p_coins: Number(grantCoins),
      p_idempotency_key: requestId,
      p_note: grantNote.trim() || 'Tikora promotional reward',
    })
    if (grantError) setError(grantError.message)
    else {
      setNotice('Promotional coins credited. New total balance: ' + Number(data).toLocaleString() + ' coins.')
      setGrantUserId(''); setGrantCoins('100'); setGrantNote(''); setGrantRequestId(null)
    }
    setBusy(false)
  }

  async function updateFinancialCase(item: FinancialCase, status: string) {
    if (!supabase || busy || item.status === status) return
    const note = window.prompt('Optional financial review note (recorded in the audit log):')
    if (note === null) return
    setBusy(true); setError(''); setNotice('')
    const { error: actionError } = await (supabase as any).rpc('admin_update_wallet_financial_case', {
      p_case_id: item.id, p_status: status, p_note: note.trim() || null,
    })
    if (actionError) setError(actionError.message)
    else { setNotice('Financial case updated.'); await load() }
    setBusy(false)
  }

  async function savePackage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    const result = await supabase.rpc('admin_save_wallet_topup_package',{
      p_id: editingId,
      p_label: draft.label.trim(),
      p_coins: Number(draft.coins),
      p_amount: Number(draft.amount),
      p_currency_code: draft.currency_code.toUpperCase(),
      p_display_order: Number(draft.display_order),
      p_active: draft.active,
    })
    if (result.error) setError(result.error.message)
    else { setNotice('Coin package saved.'); setDraft(emptyPackage); setEditingId(null); await load() }
    setBusy(false)
  }

  function editPackage(row: PackageRow) {
    setEditingId(row.id)
    setDraft({ label: row.label, coins: String(row.coins), amount: String(row.amount), currency_code: row.currency_code, display_order: String(row.display_order), active: row.active })
  }

  async function togglePackage(row: PackageRow) {
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    const result = await supabase.rpc('admin_save_wallet_topup_package',{
      p_id: row.id,p_label: row.label,p_coins: row.coins,p_amount: row.amount,
      p_currency_code: row.currency_code,p_display_order: row.display_order,p_active: !row.active,
    })
    if (result.error) setError(result.error.message)
    else { setNotice(row.active ? 'Package deactivated.' : 'Package activated.'); await load() }
    setBusy(false)
  }

  async function savePricing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setNotice('')
    const result = await supabase.rpc('admin_save_wallet_topup_settings',{
      p_currency_code: pricing.currency_code.toUpperCase(),
      p_price_per_coin: pricing.price_per_coin,
      p_min_custom_coins: pricing.min_custom_coins,
      p_max_custom_coins: pricing.max_custom_coins,
      p_custom_enabled: pricing.custom_enabled,
    })
    if (result.error) setError(result.error.message)
    else { setNotice('Custom coin pricing saved.'); await load() }
    setBusy(false)
  }

  return <div className="admin-content wallet-admin">
    <div className="admin-section-title"><div><h2>Coin packages &amp; custom pricing</h2><p>Manage what customers see in Recharge / Get Coins. New packages are inactive until you activate them.</p></div></div>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    <section className="admin-note"><strong>Payment activation safety</strong><span>Package settings control catalogue visibility and checkout quotes. Customers can only pay when PayPal credentials and webhook verification are configured. Never enter payment secrets here.</span></section>
    <section className="wallet-admin-panel">
      <h3>TikTok-style package quantity presets</h3>
      <p>Reference quantities and US web prices are prefilled. Review the regional pricing policy before activating packages; presets never activate a package automatically.</p>
      <div className="wallet-admin-actions">
        {referencePackages.map(item => <button key={item.coins} type="button" className="secondary" disabled={busy} onClick={() => { setEditingId(null); setDraft({ label: item.label, coins: String(item.coins), amount: String(item.amount), currency_code: pricing.currency_code || 'USD', display_order: String(item.display_order), active: false }); setError(''); setNotice('Preset loaded. Enter an approved price before saving.'); }}>
          {item.coins.toLocaleString()} coins
        </button>)}
      </div>
    </section>
    <section className="wallet-admin-panel">
      <h3>{editingId ? 'Edit coin package' : 'Create a coin package'}</h3>
      <form className="wallet-admin-form" onSubmit={savePackage}>
        <label>Package name<input required maxLength={80} value={draft.label} onChange={e=>setDraft({...draft,label:e.target.value})} placeholder="Starter coins" /></label>
        <label>Coin quantity<input required type="number" min="1" step="1" value={draft.coins} onChange={e=>setDraft({...draft,coins:e.target.value})} /></label>
        <label>Price<input required type="number" min="0.01" step="0.01" value={draft.amount} onChange={e=>setDraft({...draft,amount:e.target.value})} placeholder="Enter approved price" /></label>
        <label>Currency (ISO 4217)<input required minLength={3} maxLength={3} value={draft.currency_code} onChange={e=>setDraft({...draft,currency_code:e.target.value.toUpperCase()})} /></label>
        <label>Display order<input required type="number" step="1" value={draft.display_order} onChange={e=>setDraft({...draft,display_order:e.target.value})} /></label>
        <label className="wallet-admin-check"><input type="checkbox" checked={draft.active} onChange={e=>setDraft({...draft,active:e.target.checked})} /> Activate immediately</label>
        <div className="wallet-admin-actions"><button type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save package' : 'Create package'}</button>{editingId && <button type="button" className="secondary" onClick={()=>{setEditingId(null);setDraft(emptyPackage)}}>Cancel edit</button>}</div>
      </form>
    </section>
    <section className="wallet-admin-panel">
      <h3>Existing packages</h3>
      {loading ? <div className="admin-loading">Loading packages…</div> : rows.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Package</th><th>Coins</th><th>Price</th><th>Display order</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {rows.map(row=><tr key={row.id}><td><strong>{row.label}</strong></td><td>{row.coins.toLocaleString()}</td><td>{row.currency_code} {Number(row.amount).toFixed(2)}</td><td>{row.display_order}</td><td><span className={'admin-status '+(row.active?'active':'')}>{row.active?'Active':'Inactive'}</span></td><td><div className="wallet-admin-actions"><button type="button" onClick={()=>editPackage(row)} disabled={busy}>Edit</button><button type="button" className="secondary" onClick={()=>void togglePackage(row)} disabled={busy}>{row.active?'Deactivate':'Activate'}</button></div></td></tr>)}
      </tbody></table></div> : <div className="admin-empty">No coin packages have been created yet.</div>}
    </section>
    <section className="wallet-admin-panel">
      <h3>Custom coin purchases</h3>
      <p>Set one server-calculated price per coin and allowed quantity range. The customer cannot submit or override the checkout price.</p>
      <form className="wallet-admin-form" onSubmit={savePricing}>
        <label>Currency (ISO 4217)<input required minLength={3} maxLength={3} value={pricing.currency_code} onChange={e=>setPricing({...pricing,currency_code:e.target.value.toUpperCase()})} /></label>
        <label>Price per coin<input type="number" min="0.000001" step="0.000001" value={pricing.price_per_coin ?? ''} onChange={e=>setPricing({...pricing,price_per_coin:e.target.value===''?null:Number(e.target.value)})} placeholder="Set approved rate" /></label>
        <label>Minimum coins<input required type="number" min="1" step="1" value={pricing.min_custom_coins} onChange={e=>setPricing({...pricing,min_custom_coins:Number(e.target.value)})} /></label>
        <label>Maximum coins<input required type="number" min="1" step="1" value={pricing.max_custom_coins} onChange={e=>setPricing({...pricing,max_custom_coins:Number(e.target.value)})} /></label>
        <label className="wallet-admin-check"><input type="checkbox" checked={pricing.custom_enabled} onChange={e=>setPricing({...pricing,custom_enabled:e.target.checked})} /> Enable custom purchases</label>
        <div className="wallet-admin-actions"><button type="submit" disabled={busy}>Save custom pricing</button></div>
      </form>
    </section>
    <section className="wallet-admin-panel">
      <h3>Promotional coin grants</h3>
      <p>Grant non-purchased promotional coins to an account. Each request uses a stable idempotency key so retrying after a network timeout cannot credit the same grant twice.</p>
      <form className="wallet-admin-form" onSubmit={grantPromotionalCoins}>
        <label>Recipient account ID<input required value={grantUserId} onChange={event=>{setGrantUserId(event.target.value);setGrantRequestId(null)}} placeholder="Supabase user UUID" /></label>
        <label>Promotional coins<input required type="number" min="1" max="100000000" step="1" value={grantCoins} onChange={event=>{setGrantCoins(event.target.value);setGrantRequestId(null)}} /></label>
        <label>Reason / audit note<input maxLength={240} value={grantNote} onChange={event=>{setGrantNote(event.target.value);setGrantRequestId(null)}} placeholder="Creator reward, event bonus…" /></label>
        <div className="wallet-admin-actions"><button type="submit" disabled={busy || !grantUserId.trim() || !Number.isSafeInteger(Number(grantCoins)) || Number(grantCoins) < 1}>{busy ? 'Processing…' : 'Grant promotional coins'}</button></div>
      </form>
    </section>
    <section className="wallet-admin-panel">
      <h3>Refunds, disputes &amp; chargebacks</h3>
      <p>Verified PayPal notifications are recorded here for review. Status changes are audited; coin adjustments are not made automatically when a refund could exceed the user's remaining purchased balance.</p>
      {loading ? <div className="admin-loading">Loading financial cases…</div> : financialCases.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Provider case</th><th>Type</th><th>Amount</th><th>Coins at risk</th><th>Status</th><th>Received</th><th>Review</th></tr></thead><tbody>
        {financialCases.map(item => <tr key={item.id}><td><strong>{item.provider_case_id}</strong><small>{item.provider} · {item.payment_environment}</small><small>{item.reason || 'No provider reason supplied'}</small></td><td>{item.case_type}</td><td>{item.amount == null ? '—' : (item.currency_code || '') + ' ' + Number(item.amount).toFixed(2)}</td><td>{Number(item.coins_affected).toLocaleString()}</td><td><span className={'admin-status ' + item.status}>{item.status}</span></td><td>{new Date(item.created_at).toLocaleString()}</td><td><div className="wallet-admin-actions">{(['under_review','won','lost','reversed','closed'] as const).filter(status => status !== item.status).map(status => <button key={status} type="button" className="secondary" disabled={busy} onClick={() => void updateFinancialCase(item,status)}>{status.replace('_',' ')}</button>)}</div></td></tr>)}
      </tbody></table></div> : <div className="admin-empty">No verified refunds, disputes or chargebacks have been received.</div>}
    </section>
  </div>
}
