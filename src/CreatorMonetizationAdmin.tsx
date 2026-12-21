import { useCallback, useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
type Application = { user_id: string; status: string; compliance_status: string; application_note: string | null; applied_at: string | null; review_note: string | null }
type Payout = { id: string; creator_id: string; currency_code: string; amount_minor: number; status: string; requested_at: string; creator_note: string | null }
const money=(minor:number,currency:string)=>new Intl.NumberFormat(undefined,{style:'currency',currency,maximumFractionDigits:2}).format((minor||0)/100)
export default function CreatorMonetizationAdmin(){
 const [applications,setApplications]=useState<Application[]>([]),[payouts,setPayouts]=useState<Payout[]>([])
 const [provider,setProvider]=useState('paypal'),[reference,setReference]=useState(''),[note,setNote]=useState('')
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const load=useCallback(async()=>{
  if(!supabase){setError('Supabase is not configured.');setLoading(false);return}
  setLoading(true);setError('');const db=supabase as any
  const [a,p]=await Promise.all([
   db.from('creator_monetization_profiles').select('user_id,status,compliance_status,application_note,applied_at,review_note').order('applied_at',{ascending:false}).limit(100),
   db.from('creator_payout_requests').select('id,creator_id,currency_code,amount_minor,status,requested_at,creator_note').order('requested_at',{ascending:false}).limit(100)])
  if(a.error)setError(a.error.message);else setApplications(a.data??[])
  if(p.error)setError(current=>current||p.error.message);else setPayouts(p.data??[])
  setLoading(false)
 },[])
 useEffect(()=>{void load()},[load])
 async function reviewApplication(item:Application,status:string,compliance:string){
  if(!supabase||busy)return;setBusy(true);setError('');setNotice('')
  const {error:e}=await (supabase as any).rpc('admin_review_tikora_creator_monetization',{p_user_id:item.user_id,p_status:status,p_compliance_status:compliance,p_note:note.trim()||null})
  if(e)setError(e.message);else{setNotice('Creator application reviewed and audited.');setNote('');await load()}setBusy(false)
 }
 async function reviewPayout(item:Payout,status:string){
  if(!supabase||busy)return
  if(status==='paid'&&(!provider.trim()||!reference.trim())){setError('Enter the provider and verified payout reference before marking a payout paid.');return}
  setBusy(true);setError('');setNotice('')
  const {error:e}=await (supabase as any).rpc('admin_review_tikora_creator_payout',{p_payout_id:item.id,p_status:status,p_provider:status==='paid'?provider.trim():null,p_provider_payout_id:status==='paid'?reference.trim():null,p_note:note.trim()||null})
  if(e)setError(e.message);else{setNotice('Payout status updated and recorded in the financial audit.');setReference('');setNote('');await load()}setBusy(false)
 }
 return <div className="admin-content creator-monetization-admin">
  <div className="admin-section-title"><div><h2>Creator monetisation &amp; payouts</h2><p>Review eligibility, compliance and payout requests. Confirm the external provider reference before marking a payout paid.</p></div><button type="button" className="secondary" disabled={busy} onClick={()=>void load()}>Refresh</button></div>
  {error&&<div className="admin-alert error" role="alert">{error}</div>}{notice&&<div className="admin-alert success" role="status">{notice}</div>}
  {loading?<div className="admin-loading">Loading creator financial reviews…</div>:<>
   <section className="wallet-admin-panel"><h3>Monetisation applications</h3>{applications.length?<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Creator account</th><th>Application</th><th>Compliance</th><th>Submitted</th><th>Creator note</th><th>Review</th></tr></thead><tbody>{applications.map(item=><tr key={item.user_id}><td><code>{item.user_id}</code></td><td>{item.status}</td><td>{item.compliance_status}</td><td>{item.applied_at?new Date(item.applied_at).toLocaleString():'—'}</td><td>{item.application_note||'—'}</td><td><div className="wallet-admin-actions"><button type="button" disabled={busy||item.status==='approved'} onClick={()=>void reviewApplication(item,'approved','cleared')}>Approve</button><button type="button" className="secondary" disabled={busy} onClick={()=>void reviewApplication(item,'rejected','flagged')}>Reject</button><button type="button" className="secondary" disabled={busy} onClick={()=>void reviewApplication(item,'suspended','flagged')}>Suspend</button></div></td></tr>)}</tbody></table></div>:<div className="admin-empty">No creator applications have been submitted.</div>}</section>
   <section className="wallet-admin-panel"><h3>Payout requests</h3><div className="wallet-admin-form"><label>Provider for paid confirmation<input value={provider} onChange={e=>setProvider(e.target.value)} placeholder="paypal" /></label><label>Verified provider payout reference<input value={reference} onChange={e=>setReference(e.target.value)} placeholder="Required only when marking paid" /></label><label>Audit note<input value={note} onChange={e=>setNote(e.target.value)} placeholder="Optional review note" /></label></div>{payouts.length?<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Creator</th><th>Requested</th><th>Amount</th><th>Status</th><th>Creator note</th><th>Actions</th></tr></thead><tbody>{payouts.map(item=><tr key={item.id}><td><code>{item.creator_id}</code></td><td>{new Date(item.requested_at).toLocaleString()}</td><td>{money(item.amount_minor,item.currency_code)}</td><td>{item.status}</td><td>{item.creator_note||'—'}</td><td><div className="wallet-admin-actions">{item.status==='requested'&&<><button type="button" disabled={busy} onClick={()=>void reviewPayout(item,'approved')}>Approve</button><button type="button" className="secondary" disabled={busy} onClick={()=>void reviewPayout(item,'rejected')}>Reject</button></>}{item.status==='approved'&&<><button type="button" disabled={busy} onClick={()=>void reviewPayout(item,'processing')}>Mark processing</button><button type="button" className="secondary" disabled={busy} onClick={()=>void reviewPayout(item,'failed')}>Fail</button></>}{item.status==='processing'&&<><button type="button" disabled={busy||!reference.trim()} onClick={()=>void reviewPayout(item,'paid')}>Confirm paid</button><button type="button" className="secondary" disabled={busy} onClick={()=>void reviewPayout(item,'failed')}>Fail</button></>}</div></td></tr>)}</tbody></table></div>:<div className="admin-empty">No payout requests have been submitted.</div>}</section>
  </>}
 </div>
}
