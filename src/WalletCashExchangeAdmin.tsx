import { useCallback,useEffect,useState,type FormEvent } from 'react';
import { supabase } from './lib/supabase';
import './wallet-cash-exchange-admin.css';
type RateRow={currency_code:string;coins_per_unit:number;minimum_amount:number;maximum_amount:number;enabled:boolean;updated_at:string};
type Draft={currency_code:string;coins_per_unit:string;minimum_amount:string;maximum_amount:string;enabled:boolean};
const blank:Draft={currency_code:'JMD',coins_per_unit:'',minimum_amount:'100',maximum_amount:'100000',enabled:false};
export default function WalletCashExchangeAdmin(){
 const [owner,setOwner]=useState(false),[rows,setRows]=useState<RateRow[]>([]),[draft,setDraft]=useState<Draft>(blank),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const load=useCallback(async()=>{
  if(!supabase){setError('Supabase is not configured.');setLoading(false);return}
  setLoading(true);setError('');const {data:ownerData,error:ownerError}=await (supabase as any).rpc('tikora_admin_portal_is_owner');const isOwner=!ownerError&&ownerData===true;setOwner(isOwner);
  if(!isOwner){setRows([]);setLoading(false);return}
  const {data,error:loadError}=await (supabase as any).from('wallet_cash_exchange_settings').select('currency_code,coins_per_unit,minimum_amount,maximum_amount,enabled,updated_at').order('currency_code');
  if(loadError)setError(loadError.message);else setRows((data??[]) as RateRow[]);setLoading(false)
 },[]);
 useEffect(()=>{void load()},[load]);
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!supabase||!owner)return;
  const currency=draft.currency_code.trim().toUpperCase(),rate=Number(draft.coins_per_unit),minimum=Number(draft.minimum_amount),maximum=Number(draft.maximum_amount);
  if(!/^[A-Z]{3}$/.test(currency)||!Number.isFinite(rate)||rate<=0||!Number.isFinite(minimum)||minimum<=0||!Number.isFinite(maximum)||maximum<minimum){setError('Enter a valid ISO currency, positive exchange rate and valid amount limits.');return}
  setBusy(true);setError('');setNotice('');const {error:saveError}=await (supabase as any).rpc('admin_save_wallet_cash_exchange_rate',{p_currency_code:currency,p_coins_per_unit:rate,p_minimum_amount:minimum,p_maximum_amount:maximum,p_enabled:draft.enabled});
  if(saveError)setError(saveError.message);else{setNotice('Cash-to-coin exchange settings saved. Existing balances were not changed.');setDraft(blank);await load()}setBusy(false)
 }
 async function toggle(row:RateRow){
  if(!supabase||!owner)return;setBusy(true);setError('');setNotice('');const {error:saveError}=await (supabase as any).rpc('admin_save_wallet_cash_exchange_rate',{p_currency_code:row.currency_code.trim(),p_coins_per_unit:Number(row.coins_per_unit),p_minimum_amount:Number(row.minimum_amount),p_maximum_amount:Number(row.maximum_amount),p_enabled:!row.enabled});
  if(saveError)setError(saveError.message);else{setNotice(row.enabled?'Exchange rate disabled.':'Exchange rate enabled.');await load()}setBusy(false)
 }
 return <section className="wallet-exchange-admin"><div className="wallet-exchange-admin-heading"><div><span>WALLET &amp; COINS · OWNER CONTROL</span><h2>Cash-to-coin exchange rates</h2><p>Configure settled cash conversion into purchased Tikora coins. This does not change recharge prices or payout eligibility.</p></div></div>
  {error&&<div className="wallet-exchange-admin-alert error" role="alert">{error}</div>}{notice&&<div className="wallet-exchange-admin-alert success" role="status">{notice}</div>}
  {!owner?<div className="wallet-exchange-admin-note"><strong>Owner permission required</strong><p>Only the Tikora owner can configure or enable cash-to-coin rates.</p></div>:<>
   <div className="wallet-exchange-admin-note"><strong>Financial separation</strong><p>Only settled cash ledger funds can be exchanged. Coins cannot be withdrawn. Every exchange records an immutable receipt, balanced cash-ledger journal and coin transaction. Rates are disabled by default and never inferred.</p></div>
   <form className="wallet-exchange-admin-form" onSubmit={save}>
    <label>Currency<input required minLength={3} maxLength={3} value={draft.currency_code} onChange={e=>setDraft({...draft,currency_code:e.target.value.toUpperCase()})}/></label>
    <label>Coins per 1 currency unit<input required type="number" min="0.000001" step="0.000001" value={draft.coins_per_unit} onChange={e=>setDraft({...draft,coins_per_unit:e.target.value})} placeholder="Set approved rate"/></label>
    <label>Minimum cash amount<input required type="number" min="0.01" step="0.01" value={draft.minimum_amount} onChange={e=>setDraft({...draft,minimum_amount:e.target.value})}/></label>
    <label>Maximum cash amount<input required type="number" min="0.01" step="0.01" value={draft.maximum_amount} onChange={e=>setDraft({...draft,maximum_amount:e.target.value})}/></label>
    <label className="wallet-exchange-admin-check"><input type="checkbox" checked={draft.enabled} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/> Enable this currency immediately</label>
    <button type="submit" disabled={busy}>{busy?'Saving…':'Save exchange rate'}</button>
   </form>
   <div className="wallet-exchange-admin-table-wrap"><table><thead><tr><th>Currency</th><th>Coins per unit</th><th>Limits</th><th>Status</th><th>Updated</th><th>Action</th></tr></thead><tbody>
    {rows.map(row=><tr key={row.currency_code}><td>{row.currency_code.trim()}</td><td>{Number(row.coins_per_unit).toLocaleString(undefined,{maximumFractionDigits:6})}</td><td>{Number(row.minimum_amount).toFixed(2)} – {Number(row.maximum_amount).toFixed(2)}</td><td><span className={row.enabled?'active':'inactive'}>{row.enabled?'Enabled':'Disabled'}</span></td><td>{new Date(row.updated_at).toLocaleString()}</td><td><button type="button" className="wallet-exchange-admin-toggle" disabled={busy} onClick={()=>void toggle(row)}>{row.enabled?'Disable':'Enable'}</button></td></tr>)}
    {!rows.length&&<tr><td colSpan={6}>No exchange rates configured.</td></tr>}
   </tbody></table></div>
  </>}
  {loading&&<p className="wallet-exchange-admin-loading">Loading exchange controls…</p>}
 </section>
}
