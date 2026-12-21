import { useCallback,useEffect,useState } from 'react'
import { supabase } from './lib/supabase'
import './phase14-admin.css'

type Props={onNotify?:(message:string)=>void}
const money=(amount:number,currency:string)=>new Intl.NumberFormat(undefined,{style:'currency',currency,maximumFractionDigits:2}).format(Number(amount||0))
const message=(e:any)=>e?.message||String(e||'Action failed')

export default function Phase14CommerceAdmin({onNotify}:Props){
 const [sellers,setSellers]=useState<any[]>([])
 const [advertisers,setAdvertisers]=useState<any[]>([])
 const [campaigns,setCampaigns]=useState<any[]>([])
 const [refunds,setRefunds]=useState<any[]>([])
 const [settlements,setSettlements]=useState<any[]>([])
 const [disputes,setDisputes]=useState<any[]>([])
 const [affiliates,setAffiliates]=useState<any[]>([])
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const load=useCallback(async()=>{
  if(!supabase)return
  const db=supabase as any
  const [s,a,c,r,p,d,f]=await Promise.all([
   db.from('marketplace_seller_profiles').select('*').order('created_at',{ascending:false}).limit(100),
   db.from('marketplace_advertiser_accounts').select('*').order('created_at',{ascending:false}).limit(100),
   db.from('marketplace_ad_campaigns').select('*').order('created_at',{ascending:false}).limit(100),
   db.from('marketplace_refunds').select('*').order('created_at',{ascending:false}).limit(100),
   db.from('marketplace_seller_settlements').select('*').order('created_at',{ascending:false}).limit(100),
   db.from('marketplace_disputes').select('*').order('created_at',{ascending:false}).limit(100),
   db.from('marketplace_affiliate_partnerships').select('*').order('created_at',{ascending:false}).limit(100)
  ])
  const first=[s,a,c,r,p,d,f].find(x=>x.error)
  if(first){setError(first.error.message);return}
  setSellers(s.data??[]);setAdvertisers(a.data??[]);setCampaigns(c.data??[]);setRefunds(r.data??[]);setSettlements(p.data??[]);setDisputes(d.data??[]);setAffiliates(f.data??[])
 },[])
 useEffect(()=>{void load()},[load])
 async function action(fn:()=>Promise<any>,success:string){
  setBusy(true);setError('')
  try{const result=await fn();if(result?.error)throw result.error;onNotify?.(success);await load()}
  catch(e){setError(message(e))}
  finally{setBusy(false)}
 }
 async function sellerDecision(row:any,approved:boolean){
  const note=window.prompt('Review note (optional):')??''
  await action(()=> (supabase as any).rpc('marketplace_admin_review_seller',{p_seller_id:row.user_id,p_account_status:approved?'active':'suspended',p_verification_status:approved?'verified':'rejected',p_note:note}),approved?'Seller approved.':'Seller rejected.')
 }
 async function advertiserDecision(row:any,approved:boolean){
  const note=window.prompt('Review note (optional):')??''
  await action(()=> (supabase as any).rpc('marketplace_admin_review_advertiser',{p_advertiser_id:row.user_id,p_status:approved?'verified':'rejected',p_note:note}),approved?'Advertiser verified.':'Advertiser rejected.')
 }
 async function campaignDecision(row:any,status:'approved'|'rejected'|'paused'){
  const note=window.prompt('Review note (optional):')??''
  await action(()=> (supabase as any).rpc('marketplace_admin_review_campaign',{p_campaign_id:row.id,p_status:status,p_note:note}),'Campaign '+status+'.')
 }
 async function refundDecision(row:any,approved:boolean){
  const note=window.prompt('Review note (optional):')??''
  await action(()=> (supabase as any).rpc('marketplace_admin_review_refund',{p_refund_id:row.id,p_status:approved?'approved':'rejected',p_note:note}),approved?'Refund approved. Use Process PayPal refund to send funds.':'Refund rejected.')
 }
 async function processRefund(row:any){
  await action(()=> (supabase as any).functions.invoke('paypal-marketplace-refund',{body:{refundId:row.id}}),'PayPal refund processed and reconciled.')
 }
 async function affiliateDecision(row:any,status:'active'|'rejected'|'paused'){
  await action(()=> (supabase as any).rpc('marketplace_admin_review_affiliate',{p_partnership_id:row.id,p_status:status}),'Affiliate partnership '+status+'.')
 }
 async function disputeDecision(row:any,status:'won'|'lost'|'resolved'|'closed'){
  const note=window.prompt('Resolution note:')??''
  await action(()=> (supabase as any).rpc('marketplace_admin_resolve_dispute',{p_dispute_id:row.id,p_status:status,p_note:note}),'Dispute resolution saved.')
 }
 async function processPayout(row:any){
  if(!window.confirm('Send '+money(row.net_amount,row.currency_code)+' to the seller PayPal email on file?'))return
  await action(()=> (supabase as any).functions.invoke('paypal-marketplace-payout',{body:{settlementId:row.id}}),'PayPal payout submitted. Final settlement status will be confirmed by webhook.')
 }

 return <div className="admin-content phase14-admin">
  <div className="admin-section-title"><div><h2>Marketplace & Advertising Operations</h2><p>Review seller and advertiser access, moderate campaigns, process approved refunds and reconcile seller settlements.</p></div><button className="admin-refresh" onClick={()=>void load()} disabled={busy}>↻ Refresh</button></div>
  {error&&<div className="admin-alert error">{error}</div>}
  <section className="phase14-admin-section"><h3>Seller applications</h3><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Store</th><th>Owner</th><th>Account</th><th>Verification</th><th>PayPal</th><th>Review</th></tr></thead><tbody>{sellers.map(row=><tr key={row.user_id}><td><strong>{row.store_name}</strong><small>/{row.store_slug}</small></td><td><code>{row.user_id}</code></td><td>{row.account_status}</td><td>{row.verification_status}</td><td>{row.paypal_email||'Not provided'}</td><td><button disabled={busy} onClick={()=>void sellerDecision(row,true)}>Approve</button> <button disabled={busy} onClick={()=>void sellerDecision(row,false)}>Reject</button></td></tr>)}{!sellers.length&&<tr><td colSpan={6}>No seller applications.</td></tr>}</tbody></table></div></section>
  <section className="phase14-admin-section"><h3>Advertiser verification</h3><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Business</th><th>Account</th><th>Website</th><th>Status</th><th>Review</th></tr></thead><tbody>{advertisers.map(row=><tr key={row.user_id}><td>{row.business_name}</td><td><code>{row.user_id}</code></td><td>{row.website_url||'—'}</td><td>{row.verification_status}</td><td><button disabled={busy} onClick={()=>void advertiserDecision(row,true)}>Verify</button> <button disabled={busy} onClick={()=>void advertiserDecision(row,false)}>Reject</button></td></tr>)}{!advertisers.length&&<tr><td colSpan={5}>No advertiser applications.</td></tr>}</tbody></table></div></section>
  <section className="phase14-admin-section"><h3>Advertising campaigns</h3><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Campaign</th><th>Objective</th><th>Budget / spend</th><th>Status</th><th>Actions</th></tr></thead><tbody>{campaigns.map(row=><tr key={row.id}><td>{row.name}<small>{row.id.slice(0,8)}</small></td><td>{row.objective}</td><td>{money(row.total_budget,row.currency_code)} / {money(row.spend_amount,row.currency_code)}</td><td>{row.status}</td><td><button disabled={busy} onClick={()=>void campaignDecision(row,'approved')}>Approve</button> <button disabled={busy} onClick={()=>void campaignDecision(row,'rejected')}>Reject</button> {row.status==='approved'&&<button disabled={busy} onClick={()=>void action(()=> (supabase as any).rpc('marketplace_admin_activate_campaign',{p_campaign_id:row.id}),'Campaign activated.')}>Activate</button>}</td></tr>)}{!campaigns.length&&<tr><td colSpan={5}>No campaigns submitted.</td></tr>}</tbody></table></div></section>
  <section className="phase14-admin-section"><h3>Affiliate partnership approvals</h3><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Seller</th><th>Creator</th><th>Commission</th><th>Referral code</th><th>Status</th><th>Actions</th></tr></thead><tbody>{affiliates.map(row=><tr key={row.id}><td>{row.seller_id.slice(0,8)}</td><td>{row.creator_id.slice(0,8)}</td><td>{(Number(row.commission_bps)/100).toFixed(2)}%</td><td>{row.referral_code}</td><td>{row.status}</td><td>{row.status==='pending'&&<><button disabled={busy} onClick={()=>void affiliateDecision(row,'active')}>Approve</button> <button disabled={busy} onClick={()=>void affiliateDecision(row,'rejected')}>Reject</button></>}{row.status==='active'&&<button disabled={busy} onClick={()=>void affiliateDecision(row,'paused')}>Pause</button>}</td></tr>)}{!affiliates.length&&<tr><td colSpan={6}>No affiliate applications.</td></tr>}</tbody></table></div></section>
  <section className="phase14-admin-section"><h3>Buyer refund requests</h3><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Buyer</th><th>Amount</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead><tbody>{refunds.map(row=><tr key={row.id}><td>{row.order_id.slice(0,8)}</td><td>{row.buyer_id.slice(0,8)}</td><td>{money(row.requested_amount,row.currency_code)}</td><td>{row.reason}</td><td>{row.status}</td><td>{row.status==='requested'&&<><button disabled={busy} onClick={()=>void refundDecision(row,true)}>Approve</button> <button disabled={busy} onClick={()=>void refundDecision(row,false)}>Reject</button></>}{row.status==='approved'&&<button disabled={busy} onClick={()=>void processRefund(row)}>Process PayPal refund</button>}</td></tr>)}{!refunds.length&&<tr><td colSpan={6}>No refund requests.</td></tr>}</tbody></table></div></section>
  <section className="phase14-admin-section"><h3>Seller settlements</h3><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Seller</th><th>Gross</th><th>Affiliate</th><th>Net due</th><th>Status</th><th>Action</th></tr></thead><tbody>{settlements.map(row=><tr key={row.id}><td>{row.seller_id.slice(0,8)}</td><td>{money(row.gross_amount,row.currency_code)}</td><td>{money(row.affiliate_commission,row.currency_code)}</td><td>{money(row.net_amount,row.currency_code)}</td><td>{row.status}</td><td>{row.status==='pending'||row.status==='eligible'?<button disabled={busy} onClick={()=>void processPayout(row)}>Send PayPal payout</button>:row.provider_payout_id||'—'}</td></tr>)}{!settlements.length&&<tr><td colSpan={6}>No seller settlements.</td></tr>}</tbody></table></div><p className="admin-footnote">Payouts are sent through PayPal only after administrator confirmation. A settlement remains processing until PayPal confirms the individual payout item.</p></section>
  <section className="phase14-admin-section"><h3>Payment disputes</h3><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Provider case</th><th>Reason</th><th>Amount</th><th>Status</th><th>Resolution</th></tr></thead><tbody>{disputes.map(row=><tr key={row.id}><td>{row.order_id.slice(0,8)}</td><td>{row.provider_case_id}</td><td>{row.reason||'—'}</td><td>{row.amount?money(row.amount,row.currency_code):'—'}</td><td>{row.status}</td><td>{['open','under_review'].includes(row.status)&&<><button disabled={busy} onClick={()=>void disputeDecision(row,'won')}>Seller wins</button> <button disabled={busy} onClick={()=>void disputeDecision(row,'lost')}>Buyer wins</button></>}</td></tr>)}{!disputes.length&&<tr><td colSpan={6}>No payment disputes.</td></tr>}</tbody></table></div></section>
 </div>
}
