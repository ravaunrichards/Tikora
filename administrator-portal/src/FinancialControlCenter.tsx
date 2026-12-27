import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

type Row = Record<string, any>
type FinanceData = { providers: Row[]; subscriptions: Row[]; invoices: Row[]; budgets: Row[]; expenses: Row[]; summary: Row }
const emptyData: FinanceData = { providers: [], subscriptions: [], invoices: [], budgets: [], expenses: [], summary: {} }
const departments = ['Domain and websites','Hosting and infrastructure','Database and backend','Storage and media','Live streaming and calls','Email and communications','Mobile applications','AI services','Security','Backups','Analytics and monitoring','Business registration','Legal and accounting','Customer support','Marketing and advertisements','Employees and contractors','Marketplace operations','Creator payouts','Emergency reserve']
const money = (value: unknown, currency = 'USD') => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '—'
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount) } catch { return amount.toFixed(2) + ' ' + currency }
}
const when = (value: unknown) => value ? new Date(String(value)).toLocaleDateString() : '—'
const errorText = (error: any) => error?.message || String(error) || 'Request failed'

export default function FinancialControlCenter({ db }: { db: SupabaseClient }) {
  const [data, setData] = useState<FinanceData>(emptyData)
  const [tab, setTab] = useState('overview')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [provider, setProvider] = useState<Row>({ provider_key:'', provider_name:'', official_url:'', service_category:'Business operations', connected_status:'planned', billing_currency:'USD', department:'Business operations', service_importance:'normal', api_connection_status:'not_connected', notes:'' })
  const [subscription, setSubscription] = useState<Row>({ provider_id:'', plan_name:'', plan_type:'free', renewal_frequency:'monthly', currency:'USD', status:'active', auto_renewal:false })
  const [invoice, setInvoice] = useState<Row>({ invoice_number:'', description:'', amount:'', tax:'0', total:'', currency:'USD', department:'Business operations', status:'received', approval_status:'pending' })
  const [budget, setBudget] = useState<Row>({ department_key:'', department_name:'', monthly_budget:'0', annual_budget:'0', currency:'USD' })
  const [expense, setExpense] = useState<Row>({ description:'', department:'Business operations', amount:'', currency:'USD', payment_status:'recorded' })

  async function load() {
    setError('')
    const { data: result, error: failure } = await db.rpc('admin_finance_get')
    if (failure) { setError(errorText(failure)); return }
    setData({ ...emptyData, ...(result || {}) })
  }
  useEffect(() => { void load() }, [])

  async function save(name: string, payload: Row, message: string, reset: () => void) {
    setBusy(true); setError(''); setNotice('')
    try {
      const { error: failure } = await db.rpc(name, { p_payload: payload })
      if (failure) throw failure
      reset()
      setNotice(message)
      await load()
    } catch (e) { setError(errorText(e)) }
    finally { setBusy(false) }
  }
  const totals = data.summary || {}
  const providerById = useMemo(() => new Map(data.providers.map(p => [p.id, p])), [data.providers])
  const nav = [['overview','Overview'],['providers','Service providers'],['subscriptions','Subscriptions'],['invoices','Invoices & bills'],['budgets','Budgets'],['expenses','Expenses']]
  const statusTag = (status: string) => <span className={['active','paid','approved','free_plan'].includes(status) ? 'tag good' : ['overdue','failed','requires_attention','payment_pending'].includes(status) ? 'tag warning' : 'tag'}>{(status || 'unknown').replaceAll('_',' ')}</span>
  const input = (label: string, value: any, onChange: (v: string) => void, type = 'text', required = false) => <label>{label}<input type={type} value={value ?? ''} onChange={e => onChange(e.target.value)} required={required}/></label>

  return <div className="finance-control">
    <section className="panel">
      <div className="section-head"><div><div className="eyebrow">TIKORA BUSINESS OPERATIONS</div><h2>Financial Control Center</h2><p className="hint">Recorded provider costs, subscriptions, invoices, budgets and expenses. Values appear only after an administrator records or verifies them.</p></div><button className="quiet" onClick={() => void load()} disabled={busy}>Refresh data</button></div>
      <nav className="finance-tabs">{nav.map(([key,label]) => <button key={key} className={tab===key?'selected':''} onClick={() => setTab(key)}>{label}</button>)}</nav>
      {error && <div className="alert error">{error}</div>}{notice && <div className="alert success">{notice}</div>}
    </section>

    {tab==='overview' && <>
      <section className="stats-grid">
        <article className="stat-card"><small>Tracked providers</small><strong>{totals.provider_count ?? 0}</strong><span>Directory records</span></article>
        <article className="stat-card"><small>Active services</small><strong>{totals.active_services ?? 0}</strong><span>Recorded active/free/paid plans</span></article>
        <article className="stat-card"><small>Upcoming renewals</small><strong>{totals.upcoming_renewals ?? 0}</strong><span>Next 30 days</span></article>
        <article className="stat-card"><small>Pending invoices</small><strong>{totals.pending_invoices ?? 0}</strong><span>Not marked paid or cancelled</span></article>
        <article className="stat-card"><small>Overdue invoices</small><strong>{totals.overdue_invoices ?? 0}</strong><span>Based on recorded due dates</span></article>
        <article className="stat-card"><small>Monthly budget</small><strong>{money(totals.monthly_budget,'USD')}</strong><span>Recorded budget totals (USD only)</span></article>
        <article className="stat-card"><small>Annual budget</small><strong>{money(totals.annual_budget,'USD')}</strong><span>Recorded budget totals (USD only)</span></article>
        <article className="stat-card"><small>Paid expenses this month</small><strong>{money(totals.recorded_expenses_month,'USD')}</strong><span>Recorded expense currency values; mixed currencies are not converted</span></article>
      </section>
      <section className="panel"><div className="eyebrow">OPERATING CONTROL</div><h3>Important financial boundaries</h3><ul><li>Company expenses are separate from customer, creator and seller balances.</li><li>Recording an invoice or expense does not move money or confirm a payment.</li><li>Provider connection states remain NOT CONNECTED until a real connection test is completed.</li><li>Payments that cannot be performed through a verified provider API must be completed in the provider's official billing portal.</li><li>Exchange rates are stored with the invoice or expense record; no rate is fabricated automatically.</li></ul></section>
    </>}

    {tab==='providers' && <>
      <section className="panel"><div className="eyebrow">SERVICE PROVIDER REGISTER</div><h3>{provider.id ? 'Update provider record' : 'Add provider record'}</h3>
        <form className="grant-form" onSubmit={(e:FormEvent) => {e.preventDefault();void save('admin_finance_save_provider',provider,'Provider record saved.',()=>setProvider({provider_key:'',provider_name:'',official_url:'',service_category:'Business operations',connected_status:'planned',billing_currency:'USD',department:'Business operations',service_importance:'normal',api_connection_status:'not_connected',notes:''}))}}>
          {input('Provider key',provider.provider_key,v=>setProvider({...provider,provider_key:v}), 'text', true)}
          {input('Provider name',provider.provider_name,v=>setProvider({...provider,provider_name:v}), 'text', true)}
          {input('Official website',provider.official_url,v=>setProvider({...provider,official_url:v}), 'url')}
          <label>Category<select value={provider.service_category} onChange={e=>setProvider({...provider,service_category:e.target.value})}>{['Domain and DNS','Code and development','Application hosting and backend','Audio, video and live streaming','Android publishing','Apple publishing','Additional application stores','Business email','Transactional email','SMS and communications','Payment processing','Analytics','Application monitoring','Cloud storage','Password security','AI services','Customer support','Business operations'].map(x=><option key={x}>{x}</option>)}</select></label>
          <label>Service status<select value={provider.connected_status} onChange={e=>setProvider({...provider,connected_status:e.target.value})}>{['not_registered','planned','registration_pending','active','free_plan','paid_plan','payment_pending','overdue','suspended','cancelled','disconnected','requires_attention'].map(x=><option key={x} value={x}>{x.replaceAll('_',' ')}</option>)}</select></label>
          {input('Package / subscription name',provider.subscription_name,v=>setProvider({...provider,subscription_name:v}))}
          {input('Package name',provider.package_name,v=>setProvider({...provider,package_name:v}))}
          {input('Monthly price',provider.monthly_price,v=>setProvider({...provider,monthly_price:v}),'number')}
          {input('Annual price',provider.annual_price,v=>setProvider({...provider,annual_price:v}),'number')}
          <label>Billing currency<select value={provider.billing_currency||'USD'} onChange={e=>setProvider({...provider,billing_currency:e.target.value})}><option>USD</option><option>JMD</option><option>EUR</option><option>GBP</option><option>CAD</option></select></label>
          {input('Renewal date',provider.renewal_date,v=>setProvider({...provider,renewal_date:v}),'date')}
          {input('Responsible department',provider.department,v=>setProvider({...provider,department:v}))}
          {input('Masked account reference',provider.account_identifier_masked,v=>setProvider({...provider,account_identifier_masked:v}))}
          {input('Notes',provider.notes,v=>setProvider({...provider,notes:v}))}
          <div className="form-actions"><button disabled={busy}>Save provider record</button><button type="button" className="quiet" onClick={()=>setProvider({provider_key:'',provider_name:'',official_url:'',service_category:'Business operations',connected_status:'planned',billing_currency:'USD',department:'Business operations',service_importance:'normal',api_connection_status:'not_connected',notes:''})}>Clear</button></div>
        </form>
      </section>
      <section className="panel"><h3>Provider directory ({data.providers.length})</h3>{data.providers.map(p=><article className="record" key={p.id}><div><b>{p.provider_name}</b><small>{p.service_category} · {p.department} · {p.billing_currency}</small><p>{statusTag(p.connected_status)} <span className="tag warning">{p.api_connection_status==='connected'?'API connected': 'NOT CONNECTED'}</span></p><small>Monthly {money(p.monthly_price,p.billing_currency)} · Annual {money(p.annual_price,p.billing_currency)} · Renewal {when(p.renewal_date)}</small>{p.notes&&<p>{p.notes}</p>}</div><div className="record-actions">{p.official_url&&<a href={p.official_url} target="_blank" rel="noreferrer">Official website ↗</a>}<button className="mini" onClick={()=>{setProvider({...p});window.scrollTo({top:0,behavior:'smooth'})}}>Edit</button></div></article>)}</section>
    </>}

    {tab==='subscriptions' && <>
      <section className="panel"><div className="eyebrow">SUBSCRIPTION REGISTER</div><h3>Add subscription</h3><form className="grant-form" onSubmit={(e:FormEvent)=>{e.preventDefault();void save('admin_finance_save_subscription',subscription,'Subscription saved.',()=>setSubscription({provider_id:'',plan_name:'',plan_type:'free',renewal_frequency:'monthly',currency:'USD',status:'active',auto_renewal:false}))}}>
        <label>Provider<select required value={subscription.provider_id} onChange={e=>setSubscription({...subscription,provider_id:e.target.value})}><option value="">Select provider</option>{data.providers.map(p=><option key={p.id} value={p.id}>{p.provider_name}</option>)}</select></label>
        {input('Plan name',subscription.plan_name,v=>setSubscription({...subscription,plan_name:v}),'text',true)}
        <label>Plan type<select value={subscription.plan_type} onChange={e=>setSubscription({...subscription,plan_type:e.target.value})}><option value="free">Free</option><option value="paid">Paid</option><option value="usage_based">Usage based</option><option value="one_time">One time</option></select></label>
        {input('Start date',subscription.start_date,v=>setSubscription({...subscription,start_date:v}),'date')}
        {input('Next payment date',subscription.next_payment_date,v=>setSubscription({...subscription,next_payment_date:v}),'date')}
        <label>Renewal frequency<select value={subscription.renewal_frequency} onChange={e=>setSubscription({...subscription,renewal_frequency:e.target.value})}>{['monthly','quarterly','semi_annual','annual','one_time','usage_based','none'].map(x=><option key={x}>{x}</option>)}</select></label>
        {input('Monthly amount',subscription.monthly_amount,v=>setSubscription({...subscription,monthly_amount:v}),'number')}
        {input('Annual amount',subscription.annual_amount,v=>setSubscription({...subscription,annual_amount:v}),'number')}
        <label>Currency<select value={subscription.currency} onChange={e=>setSubscription({...subscription,currency:e.target.value})}><option>USD</option><option>JMD</option><option>EUR</option><option>GBP</option><option>CAD</option></select></label>
        <label>Provider billing portal URL<input type="url" value={subscription.provider_billing_url||''} onChange={e=>setSubscription({...subscription,provider_billing_url:e.target.value})}/></label>
        <label className="check"><input type="checkbox" checked={Boolean(subscription.auto_renewal)} onChange={e=>setSubscription({...subscription,auto_renewal:e.target.checked})}/>Auto-renewal recorded as enabled</label>
        <button disabled={busy||!data.providers.length}>Save subscription</button>
      </form></section>
      <section className="panel"><h3>Subscriptions ({data.subscriptions.length})</h3>{data.subscriptions.map(s=><article className="record" key={s.id}><div><b>{s.provider_name} · {s.plan_name}</b><small>{s.plan_type} · {s.renewal_frequency} · {s.currency}</small><p>{statusTag(s.status)} · Next payment {when(s.next_payment_date)} · Auto-renewal {s.auto_renewal?'On':'Off'}</p><small>Monthly {money(s.monthly_amount,s.currency)} · Annual {money(s.annual_amount,s.currency)}</small></div><div className="record-actions">{s.provider_billing_url&&<a href={s.provider_billing_url} target="_blank" rel="noreferrer">OPEN PROVIDER BILLING PORTAL ↗</a>}</div></article>)}</section>
    </>}

    {tab==='invoices' && <>
      <section className="panel"><div className="eyebrow">INVOICE CENTER</div><h3>Record invoice</h3><form className="grant-form" onSubmit={(e:FormEvent)=>{e.preventDefault();const totalValue=invoice.total===''?Number(invoice.amount||0)+Number(invoice.tax||0):Number(invoice.total);if(invoice.status==='paid'&&(!invoice.payment_reference||Number(invoice.actual_paid_amount||0)<totalValue||!invoice.paid_at)){setError('Only record an invoice as paid after provider confirmation, with a payment reference, full paid amount and payment date.');return}void save('admin_finance_save_invoice',{...invoice,total:totalValue},'Invoice recorded. No payment was initiated.',()=>setInvoice({invoice_number:'',description:'',amount:'',tax:'0',total:'',currency:'USD',department:'Business operations',status:'received',approval_status:'pending'}))}}>
        {input('Invoice number',invoice.invoice_number,v=>setInvoice({...invoice,invoice_number:v}),'text',true)}
        <label>Provider<select value={invoice.provider_id||''} onChange={e=>setInvoice({...invoice,provider_id:e.target.value})}><option value="">Select provider</option>{data.providers.map(p=><option key={p.id} value={p.id}>{p.provider_name}</option>)}</select></label>
        {input('Description',invoice.description,v=>setInvoice({...invoice,description:v}),'text',true)}
        {input('Invoice date',invoice.invoice_date,v=>setInvoice({...invoice,invoice_date:v}),'date')}
        {input('Due date',invoice.due_date,v=>setInvoice({...invoice,due_date:v}),'date')}
        {input('Amount before tax',invoice.amount,v=>setInvoice({...invoice,amount:v}),'number',true)}
        {input('Tax',invoice.tax,v=>setInvoice({...invoice,tax:v}),'number')}
        {input('Total',invoice.total,v=>setInvoice({...invoice,total:v}),'number')}
        <label>Currency<select value={invoice.currency} onChange={e=>setInvoice({...invoice,currency:e.target.value})}><option>USD</option><option>JMD</option><option>EUR</option><option>GBP</option><option>CAD</option></select></label>
        <label>Department<select value={invoice.department} onChange={e=>setInvoice({...invoice,department:e.target.value})}>{departments.map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Invoice status<select value={invoice.status} onChange={e=>setInvoice({...invoice,status:e.target.value})}>{['received','under_review','awaiting_approval','approved','payment_scheduled','payment_initiated','paid','partially_paid','failed','disputed','overdue','cancelled'].map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Approval status<select value={invoice.approval_status} onChange={e=>setInvoice({...invoice,approval_status:e.target.value})}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="not_required">Not required</option></select></label>
        {input('Invoice file path (private storage reference)',invoice.invoice_file_path,v=>setInvoice({...invoice,invoice_file_path:v}))}
        {input('Payment reference (only after provider confirmation)',invoice.payment_reference,v=>setInvoice({...invoice,payment_reference:v}))}
        {input('Receipt file path (private storage reference)',invoice.receipt_file_path,v=>setInvoice({...invoice,receipt_file_path:v}))}
        {input('Actual paid amount (only after provider confirmation)',invoice.actual_paid_amount,v=>setInvoice({...invoice,actual_paid_amount:v}),'number')}
        {input('Payment date (only after provider confirmation)',invoice.paid_at,v=>setInvoice({...invoice,paid_at:v}),'date')}
        <p className="hint">A paid status requires the provider's confirmed reference, the full paid amount and payment date. This form records a reconciliation; it does not initiate a payment.</p>
        <button disabled={busy}>Save invoice record</button>
      </form></section>
      <section className="panel"><h3>Invoices ({data.invoices.length})</h3>{data.invoices.map(i=><article className="record" key={i.id}><div><b>{i.invoice_number} · {i.provider_name||'Provider not assigned'}</b><small>{i.description} · Due {when(i.due_date)}</small><p>{statusTag(i.status)} · Approval {i.approval_status}</p><strong>{money(i.total,i.currency)}</strong><small>Original invoice amount preserved · paid amount recorded {money(i.actual_paid_amount,i.currency)}</small></div><div className="record-actions">{i.provider_id&&providerById.get(i.provider_id)?.official_url&&<a href={providerById.get(i.provider_id)?.official_url} target="_blank" rel="noreferrer">OPEN PROVIDER BILLING PORTAL ↗</a>}</div></article>)}</section>
    </>}

    {tab==='budgets' && <>
      <section className="panel"><div className="eyebrow">DEPARTMENT BUDGETS</div><h3>Set monthly and annual allocation</h3><form className="grant-form" onSubmit={(e:FormEvent)=>{e.preventDefault();void save('admin_finance_save_budget',budget,'Department budget saved.',()=>setBudget({department_key:'',department_name:'',monthly_budget:'0',annual_budget:'0',currency:'USD'}))}}>
        <label>Department<select value={budget.department_name} onChange={e=>setBudget({...budget,department_name:e.target.value,department_key:e.target.value.toLowerCase().replaceAll(/[^a-z0-9]+/g,'-')})}><option value="">Select department</option>{departments.map(x=><option key={x}>{x}</option>)}</select></label>
        {input('Monthly budget',budget.monthly_budget,v=>setBudget({...budget,monthly_budget:v}),'number')}
        {input('Annual budget',budget.annual_budget,v=>setBudget({...budget,annual_budget:v}),'number')}
        <label>Currency<select value={budget.currency} onChange={e=>setBudget({...budget,currency:e.target.value})}><option>USD</option><option>JMD</option></select></label>
        {input('Department manager',budget.department_manager,v=>setBudget({...budget,department_manager:v}))}
        {input('Notes',budget.notes,v=>setBudget({...budget,notes:v}))}
        <button disabled={busy||!budget.department_name}>Save budget</button>
      </form></section>
      <section className="panel"><h3>Budget allocations ({data.budgets.length})</h3>{data.budgets.map(b=><article className="record" key={b.id}><div><b>{b.department_name}</b><small>Manager {b.department_manager||'Not assigned'}</small><p>Monthly {money(b.monthly_budget,b.currency)} · Annual {money(b.annual_budget,b.currency)} · {b.currency}</p></div></article>)}</section>
    </>}

    {tab==='expenses' && <>
      <section className="panel"><div className="eyebrow">EXPENSE REGISTER</div><h3>Record a company expense</h3><form className="grant-form" onSubmit={(e:FormEvent)=>{e.preventDefault();void save('admin_finance_save_expense',expense,'Expense recorded.',()=>setExpense({description:'',department:'Business operations',amount:'',currency:'USD',payment_status:'recorded'}))}}>
        {input('Description',expense.description,v=>setExpense({...expense,description:v}),'text',true)}
        <label>Department<select value={expense.department} onChange={e=>setExpense({...expense,department:e.target.value})}>{departments.map(x=><option key={x}>{x}</option>)}</select></label>
        {input('Expense date',expense.expense_date,v=>setExpense({...expense,expense_date:v}),'date')}
        {input('Amount',expense.amount,v=>setExpense({...expense,amount:v}),'number',true)}
        <label>Currency<select value={expense.currency} onChange={e=>setExpense({...expense,currency:e.target.value})}><option>USD</option><option>JMD</option><option>EUR</option><option>GBP</option></select></label>
        <label>Payment status<select value={expense.payment_status} onChange={e=>setExpense({...expense,payment_status:e.target.value})}><option value="recorded">Recorded, not confirmed paid</option><option value="pending">Pending</option><option value="paid">Paid, provider-confirmed</option><option value="failed">Failed</option><option value="refunded">Refunded</option><option value="disputed">Disputed</option></select></label>
        {input('Invoice reference',expense.invoice_reference,v=>setExpense({...expense,invoice_reference:v}))}
        {input('Receipt reference',expense.receipt_reference,v=>setExpense({...expense,receipt_reference:v}))}
        <button disabled={busy}>Save expense record</button>
      </form></section>
      <section className="panel"><h3>Expense history ({data.expenses.length})</h3>{data.expenses.map(e=><article className="record" key={e.id}><div><b>{e.description}</b><small>{e.department} · {when(e.expense_date)} · {e.payment_status}</small><strong>{money(e.amount,e.currency)}</strong></div></article>)}</section>
    </>}
  </div>
}
